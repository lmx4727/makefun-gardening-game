// Screenshot + play-test driver for Sprout & Spade (my own code, Node stdlib only).
// Launches headless Chrome, drives it over the DevTools Protocol with the built-in
// WebSocket client, and: (a) captures the four ?shot= scenes as JPEGs into
// screenshots/; (b) play-tests the live game with real mouse clicks and reports
// console errors and network requests. The game is loaded over file:// (see the
// GAME_URL note below) because this Chromium build blocks localhost navigation.
//
// Usage:
//   node scripts/shots-driver.mjs --shots        # capture the 4 screenshots
//   node scripts/shots-driver.mjs --playtest     # live play-test, no screenshots
//   node scripts/shots-driver.mjs --shots --playtest
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const CHROME = '/opt/meta-chromium/chrome';
const PORT = 8080;
const DEBUG_PORT = 9222;
// This Chromium build refuses to start without a valid Hatch WebGL domain policy.
// The game uses 2D canvas only (no WebGL); the policy file just has to be valid.
// Policy file /tmp/webgl-policy.txt: "hatch-webgl-allowed-domains-v1\nexample.com\n",
// sha256 c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e (validated with
// --hatch-validate-webgl-allowed-domains --version).
const WEBGL_POLICY_FILE = '/tmp/webgl-policy.txt';
const WEBGL_POLICY_SHA = 'c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e';
// Chrome's Local Network Access check blocks http://127.0.0.1 navigation in this
// build (ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS), even with the
// LocalNetworkAccessAllowedForUrls managed policy set. So the game is tested
// over file:// with --allow-file-access-from-files (ES modules load fine that
// way). The game makes no network requests, so file:// is a faithful test.
const GAME_URL = pathToFileURL(resolve(root, 'game', 'index.html')).href;

const doShots = process.argv.includes('--shots');
const doPlaytest = process.argv.includes('--playtest');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // Not up yet.
    }
    await sleep(200);
  }
  throw new Error(`timed out waiting for ${url}`);
}

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id && this.pending.has(data.id)) {
        const { resolve, reject } = this.pending.get(data.id);
        this.pending.delete(data.id);
        if (data.error) reject(new Error(JSON.stringify(data.error)));
        else resolve(data.result);
      } else if (data.method) {
        this.events.push(data);
      }
    };
  }

  async call(method, params = {}, sessionId) {
    await this.ready;
    const id = this.nextId;
    this.nextId += 1;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    this.ws.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP call timed out: ${method}`));
        }
      }, 30000);
    });
  }

  async evaluate(sessionId, expression) {
    const r = await this.call('Runtime.evaluate', { expression, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error(`page exception: ${JSON.stringify(r.exceptionDetails).slice(0, 400)}`);
    return r.result?.value;
  }

  close() {
    this.ws.close();
  }
}

async function main() {
  mkdirSync(join(root, 'screenshots'), { recursive: true });
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--hatch-webgl-allowed-domains-file=${WEBGL_POLICY_FILE}`,
    `--hatch-webgl-allowed-domains-sha256=${WEBGL_POLICY_SHA}`,
    '--allow-file-access-from-files',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1280,720',
    '--user-data-dir=/tmp/garden-chrome-profile',
    'about:blank',
  ], { stdio: 'ignore' });
  try {
    await waitFor(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
    const version = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`)).json();
    const cdp = new Cdp(version.webSocketDebuggerUrl);
    const consoleErrors = [];
    const networkUrls = [];
    cdp.ws.onmessage = ((orig) => (msg) => {
      orig(msg);
      try {
        const data = JSON.parse(msg.data);
        if (data.method === 'Runtime.exceptionThrown') {
          consoleErrors.push(data.params?.exceptionDetails?.text ?? 'exception');
        } else if (data.method === 'Log.entryAdded' && data.params?.entry?.level === 'error') {
          consoleErrors.push(data.params.entry.text);
        } else if (data.method === 'Network.requestWillBeSent') {
          networkUrls.push(data.params?.request?.url ?? '');
        }
      } catch {
        // Ignore malformed frames.
      }
    })(cdp.ws.onmessage);

    async function openTab(url) {
      const { targetId } = await cdp.call('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await cdp.call('Target.attachToTarget', { targetId, flatten: true });
      await cdp.call('Page.enable', {}, sessionId);
      await cdp.call('Runtime.enable', {}, sessionId);
      await cdp.call('Log.enable', {}, sessionId);
      await cdp.call('Network.enable', {}, sessionId);
      // --window-size=1280,720 leaves a 1280x583 viewport in this headless
      // build; force exactly 1280x720 so client pixels equal logical pixels.
      await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sessionId);
      await cdp.call('Page.navigate', { url }, sessionId);
      return sessionId;
    }

    async function waitShotReady(sessionId, timeoutMs = 15000) {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        try {
          if (await cdp.evaluate(sessionId, 'window.__shotReady === true')) return true;
        } catch {
          // Page still loading.
        }
        await sleep(200);
      }
      return false;
    }

    async function waitLoaded(sessionId, timeoutMs = 15000) {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        try {
          if (await cdp.evaluate(sessionId, 'document.readyState === "complete" && !!window.__garden')) return true;
        } catch {
          // Page still loading.
        }
        await sleep(200);
      }
      return false;
    }

    if (doShots) {
      const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
      for (const shot of shots) {
        const url = GAME_URL + shot.query;
        const sessionId = await openTab(url);
        const ready = await waitShotReady(sessionId);
        if (!ready) {
          console.log(`SHOT FAIL ${shot.name}: __shotReady never became true`);
          continue;
        }
        await sleep(300);
        const { data } = await cdp.call('Page.captureScreenshot', { format: 'jpeg', quality: 85 }, sessionId);
        const file = join(root, 'screenshots', shot.name);
        writeFileSync(file, Buffer.from(data, 'base64'));
        const size = Buffer.from(data, 'base64').length;
        console.log(`SHOT OK ${shot.name}: ${size} bytes${size > 262144 ? ' (OVER 256 KiB!)' : ''}`);
      }
    }

    if (doPlaytest) {
      const sessionId = await openTab(GAME_URL);
      const loaded = await waitLoaded(sessionId);
      console.log(`PLAYTEST loaded: ${loaded}`);
      // Start the game with a real click, then plant/water/harvest via real clicks.
      async function click(x, y) {
        await cdp.call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }, sessionId);
        await cdp.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }, sessionId);
        await sleep(150);
      }
      // Click anywhere to start from the title screen.
      await click(640, 360);
      await sleep(300);
      const screenAfterStart = await cdp.evaluate(sessionId, 'window.__garden.state.day');
      console.log(`PLAYTEST after start click: day=${screenAfterStart}`);
      // Plot 0 centre in logical pixels: x=40+188/2=134, y=104+102*0.62≈167.
      await click(134, 167); // plant radish (selected seed 1)
      await sleep(200);
      const planted = await cdp.evaluate(sessionId, 'window.__garden.state.plots[0].crop?.type ?? null');
      console.log(`PLAYTEST planted plot 0: ${planted}`);
      await click(134, 167); // water it
      await sleep(200);
      const moisture = await cdp.evaluate(sessionId, 'window.__garden.state.plots[0].moisture');
      console.log(`PLAYTEST moisture plot 0 after water: ${moisture}`);
      // End the day via the End Day button (x 1122..1240, y 600..676).
      await click(1180, 638);
      await sleep(300);
      const day = await cdp.evaluate(sessionId, 'window.__garden.state.day');
      const growth = await cdp.evaluate(sessionId, 'window.__garden.state.plots[0].crop?.growth');
      console.log(`PLAYTEST after End Day: day=${day} growth=${growth}`);
      // Harvest the ripe radish.
      await click(134, 167);
      await sleep(200);
      const coins = await cdp.evaluate(sessionId, 'window.__garden.state.coins');
      const cropAfter = await cdp.evaluate(sessionId, 'window.__garden.state.plots[0].crop');
      console.log(`PLAYTEST after harvest: coins=${coins} crop=${JSON.stringify(cropAfter)}`);
      // Spawn a pest and squish it with a real click on its real position.
      // (End Day may already have spawned a night pest, so target the last one.)
      await cdp.evaluate(sessionId, 'window.__garden.spawnPest(5, "snail")');
      await sleep(100);
      const pest = await cdp.evaluate(sessionId, 'JSON.stringify(window.__garden.state.pests.at(-1))');
      console.log(`PLAYTEST pest spawned: ${pest}`);
      const pestsBefore = await cdp.evaluate(sessionId, 'window.__garden.state.pests.length');
      // Pest at progress ~0 sits off-screen; advance it, then click its real position.
      await cdp.evaluate(sessionId, 'window.__garden.state.pests.at(-1).progress = 0.5');
      await sleep(100);
      const posJson = await cdp.evaluate(sessionId, `(() => {
        const p = window.__garden.state.pests.at(-1);
        if (!p) return null;
        // One formula, owned by the game (render.js pestScreenPos, exposed on
        // window.__ui): the driver must not re-derive the layout by hand.
        const pos = window.__ui.pestScreenPos(p.plot, p.progress);
        return JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) });
      })()`);
      const pos = JSON.parse(posJson);
      console.log(`PLAYTEST pest position: ${JSON.stringify(pos)}`);
      await click(pos.x, pos.y);
      await sleep(200);
      const pestsLeft = await cdp.evaluate(sessionId, 'window.__garden.state.pests.length');
      const coinsAfter = await cdp.evaluate(sessionId, 'window.__garden.state.coins');
      console.log(`PLAYTEST after squish click: pests=${pestsLeft} (was ${pestsBefore}) coins=${coinsAfter}`);
      await sleep(500);
    }

    console.log(`CONSOLE ERRORS: ${consoleErrors.length}`);
    for (const e of consoleErrors.slice(0, 10)) console.log(`  - ${String(e).slice(0, 300)}`);
    const external = networkUrls.filter((u) => u && !u.startsWith(`http://127.0.0.1:${PORT}`) && !u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:'));
    console.log(`NETWORK REQUESTS: ${networkUrls.length} total, ${external.length} external`);
    for (const u of external.slice(0, 10)) console.log(`  - ${u}`);
    cdp.close();
  } finally {
    chrome.kill('SIGKILL');
  }
}

main().catch((err) => {
  console.error(`DRIVER FAILED: ${err.message}`);
  process.exit(1);
});
