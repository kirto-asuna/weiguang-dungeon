// End-to-end smoke test for the CC0 prototype.
// Usage: node tools/smoke-test.mjs
// Online: set TEST_URL=https://kirto-asuna.github.io/weiguang-dungeon/ before running.
// Requires Microsoft Edge (or set EDGE_PATH). Does not need npm packages.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const edgePath = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = Number(process.env.CDP_PORT || 9357);
const profileDir = path.join(root, '.edge-profile-test');
const screenshotDir = path.join(root, 'screenshots');
const baseUrl = process.env.TEST_URL || pathToFileURL(path.join(root, 'index.html')).href;
const pageUrl = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}debug=1`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (!existsSync(edgePath)) {
  console.error(`Edge not found at "${edgePath}". Set EDGE_PATH to the executable.`);
  process.exit(2);
}

mkdirSync(screenshotDir, { recursive: true });
try {
  rmSync(profileDir, { recursive: true, force: true });
} catch (err) {
  // A prior Edge run may still be holding the profile; a new directory is not required for the test.
}

const edge = spawn(
  edgePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--window-size=1280,720',
    '--force-device-scale-factor=1',
    '--allow-file-access-from-files',
    '--disable-crash-reporter',
    '--no-first-run',
    '--disable-sync',
    '--disable-extensions',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--mute-audio',
    `--user-data-dir=${profileDir}`,
    `--remote-debugging-port=${port}`,
    '--remote-allow-origins=*',
    'about:blank',
  ],
  { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }
);

let edgeLog = '';
edge.stdout.on('data', (chunk) => {
  edgeLog += chunk.toString();
});
edge.stderr.on('data', (chunk) => {
  edgeLog += chunk.toString();
});

function stopEdge() {
  try {
    edge.kill();
  } catch (err) {
    // Best effort.
  }
  try {
    if (process.platform === 'win32' && edge.pid) {
      spawnSync('taskkill', ['/PID', String(edge.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    }
  } catch (err) {
    // Best effort.
  }
}

class Cdp {
  constructor(url) {
    this.url = url;
    this.nextId = 1;
    this.pending = new Map();
    this.handlers = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.url);
    this.ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(`${message.error.message} (${JSON.stringify(message.error.data || '')})`));
        else pending.resolve(message.result);
        return;
      }
      const handlers = this.handlers.get(message.method) || [];
      for (const handler of handlers) handler(message.params);
    });
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', () => reject(new Error('CDP WebSocket connection failed')), { once: true });
    });
  }

  on(method, handler) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(handler);
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
}

async function findPageTarget() {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (response.ok) {
        const targets = await response.json();
        const page = targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl);
        if (page) return page;
      }
    } catch (err) {
      // Edge is still starting.
    }
    await sleep(200);
  }
  throw new Error(`Edge did not expose a CDP target.\n${edgeLog.slice(-3000)}`);
}

async function main() {
  const target = await findPageTarget();
  const cdp = new Cdp(target.webSocketDebuggerUrl);
  await cdp.connect();

  const exceptions = [];
  const consoleErrors = [];
  const logErrors = [];
  const badResponses = [];
  cdp.on('Network.responseReceived', (params) => {
    if (params.response.status >= 400) badResponses.push(`${params.response.status} ${params.response.url}`);
  });
  cdp.on('Runtime.exceptionThrown', (params) => {
    exceptions.push(params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'unknown exception');
  });
  cdp.on('Runtime.consoleAPICalled', (params) => {
    if (params.type === 'error') {
      consoleErrors.push(params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
    }
  });
  cdp.on('Log.entryAdded', (params) => {
    if (params.entry.level === 'error') logErrors.push(`${params.entry.text} (${params.entry.url || ''})`);
  });

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 720,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.send('Page.navigate', { url: pageUrl });

  async function evaluate(expression) {
    const result = await cdp.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) {
      throw new Error(`Evaluation failed: ${result.exceptionDetails.text}`);
    }
    return result.result.value;
  }

  const snapshot = () =>
    evaluate('window.__microDungeonDebug ? window.__microDungeonDebug.snapshot() : null');

  async function waitFor(predicate, label, timeout = 10000) {
    const deadline = Date.now() + timeout;
    let last;
    while (Date.now() < deadline) {
      try {
        last = await snapshot();
        if (last && predicate(last)) return last;
      } catch (err) {
        // The page may be navigating or reloading.
      }
      await sleep(80);
    }
    throw new Error(`Timed out waiting for ${label}. Last state: ${JSON.stringify(last)}`);
  }

  async function screenshot(name) {
    await sleep(120);
    const result = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    writeFileSync(path.join(screenshotDir, name), Buffer.from(result.data, 'base64'));
    console.log(`screenshot ${name}`);
  }

  function check(name, condition, details = '') {
    if (!condition) throw new Error(`CHECK FAILED: ${name} ${details}`);
    console.log(`PASS ${name}`);
  }

  async function rectOf(selector) {
    return evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height };
    })()`);
  }

  async function clickSelector(selector) {
    const rect = await rectOf(selector);
    if (!rect) throw new Error(`Element not found: ${selector}`);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rect.x, y: rect.y });
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: rect.x,
      y: rect.y,
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: rect.x,
      y: rect.y,
      button: 'left',
      buttons: 0,
      clickCount: 1,
    });
  }

  async function keyDown(code, key, vk) {
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      code,
      key,
      windowsVirtualKeyCode: vk,
      nativeVirtualKeyCode: vk,
    });
  }

  async function keyUp(code, key, vk) {
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      code,
      key,
      windowsVirtualKeyCode: vk,
      nativeVirtualKeyCode: vk,
    });
  }

  async function pressKey(code, key, vk, holdMs = 50) {
    await keyDown(code, key, vk);
    await sleep(holdMs);
    await keyUp(code, key, vk);
  }

  async function gameToClient(gx, gy) {
    const rect = await evaluate(`(() => {
      const r = document.getElementById('game').getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    })()`);
    return {
      x: rect.left + (gx / 640) * rect.width,
      y: rect.top + (gy / 360) * rect.height,
    };
  }

  const debugCall = (method, ...args) =>
    evaluate(`window.__microDungeonDebug[${JSON.stringify(method)}](${args.map((arg) => JSON.stringify(arg)).join(', ')})`);

  try {
    let snap = await waitFor((s) => s.state === 'title' && s.sheetReady, 'title screen ready', 20000);
    check('title screen ready', snap.visibleScreen === 'title');
    check('start button enabled', await evaluate('!document.getElementById("btn-start").disabled'));
    check('v0.2 title label is shown', await evaluate('document.querySelector("#screen-title .eyebrow").textContent.includes("v0.2")'));
    check('title background art is wired in', await evaluate('getComputedStyle(document.getElementById("screen-title")).backgroundImage.includes("title-bg.svg")'));
    await screenshot('01-title.png');

    // Mute toggle via a real click on the title button.
    await clickSelector('#btn-mute-title');
    snap = await waitFor((s) => s.muted === true, 'mute enabled');
    check('mute button turns sound off', await evaluate('document.getElementById("btn-mute-title").textContent === "音效：关"'));
    await clickSelector('#btn-mute-title');
    snap = await waitFor((s) => s.muted === false, 'mute disabled');
    check('mute button turns sound back on', await evaluate('document.getElementById("btn-mute-title").textContent === "音效：开"'));

    // Start the run.
    await clickSelector('#btn-start');
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 0, 'game starts');
    check('start button starts a run', snap.hp === 5 && snap.weapons.includes('staff'));
    await sleep(350);
    await screenshot('02-start-room.png');

    // Movement.
    const xBefore = snap.player.x;
    await keyDown('KeyD', 'd', 68);
    await sleep(420);
    await keyUp('KeyD', 'd', 68);
    snap = await waitFor((s) => s.state === 'playing', 'still playing after moving');
    check('WASD moves the player', snap.player.x > xBefore + 10, `x ${xBefore} -> ${snap.player.x}`);

    // Dash.
    await pressKey('Space', ' ', 32);
    await sleep(90);
    snap = await waitFor((s) => s.state === 'playing', 'still playing after dash');
    check('Space starts a dash and cooldown', snap.player.dashCd > 0.2, `dashCd=${snap.player.dashCd}`);

    // Aim with the mouse and fire.
    const aim = await gameToClient(520, 150);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: aim.x, y: aim.y });
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: aim.x,
      y: aim.y,
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    await sleep(260);
    snap = await waitFor((s) => s.state === 'playing', 'still playing while firing');
    check('left mouse fires projectiles', snap.bullets > 0 || snap.fireCd > 0, `bullets=${snap.bullets}, fireCd=${snap.fireCd}`);
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: aim.x,
      y: aim.y,
      button: 'left',
      buttons: 0,
      clickCount: 1,
    });

    // Walk through the starting portal to the first combat room.
    await debugCall('goPortal');
    snap = await waitFor((s) => s.roomIndex === 1, 'enter first combat room');
    check('portal transitions to combat room', snap.roomType === 'combat' && snap.enemies.length === 4);
    await sleep(250);
    await screenshot('03-combat-room.png');

    // Real combat check: teleport close to a slime, keep the mouse on it, and hold fire.
    const firstTarget = snap.enemies.find((enemy) => enemy.type === 'slime');
    await debugCall('teleport', firstTarget.x, firstTarget.y + 55);
    let target = firstTarget;
    let targetPoint = await gameToClient(target.x, target.y);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: targetPoint.x, y: targetPoint.y });
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: targetPoint.x,
      y: targetPoint.y,
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    for (let i = 0; i < 28; i += 1) {
      await sleep(45);
      const current = await snapshot();
      const nextTarget = current.enemies.find((enemy) => enemy.type === 'slime');
      if (!nextTarget) break;
      target = nextTarget;
      targetPoint = await gameToClient(target.x, target.y);
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: targetPoint.x, y: targetPoint.y });
    }
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: targetPoint.x,
      y: targetPoint.y,
      button: 'left',
      buttons: 0,
      clickCount: 1,
    });
    snap = await waitFor((s) => s.kills >= 1, 'a real shot kills a slime', 5000);
    check('aimed left-click shots damage and kill enemies', snap.kills >= 1 && snap.enemies.length < 4);

    // Clear the rest of the room with the debug helper, then use the portal normally.
    await debugCall('killAll');
    snap = await waitFor((s) => s.portalActive && s.enemies.length === 0, 'combat room cleared');
    check('last enemy opens the portal', snap.portalActive === true && snap.kills >= 4);
    await sleep(600);
    await debugCall('goPortal');
    snap = await waitFor((s) => s.roomIndex === 2, 'enter second combat room');
    check('second combat room loaded', snap.roomType === 'combat' && snap.enemies.length === 6);
    await debugCall('killAll');
    await waitFor((s) => s.portalActive && s.enemies.length === 0, 'second combat room cleared');
    await sleep(600);
    await debugCall('goPortal');
    snap = await waitFor((s) => s.roomIndex === 3 && s.roomType === 'chest', 'enter chest room');
    check('chest room starts locked', snap.portalActive === false && snap.weapons.length === 1);
    await sleep(250);
    await screenshot('04-chest-room.png');

    // Interact with the chest using E.
    await debugCall('teleport', 320, 174);
    await pressKey('KeyE', 'e', 69);
    snap = await waitFor((s) => s.chestOpened && s.portalActive, 'chest opened');
    check('E opens the chest and grants the scatter weapon', snap.weapons.includes('scatter'));
    await pressKey('KeyQ', 'q', 81);
    snap = await waitFor((s) => s.weaponIndex === 1, 'weapon switched');
    check('Q switches to the second weapon', snap.weaponIndex === 1);
    await sleep(280);
    await screenshot('05-chest-opened.png');

    await sleep(500);
    await debugCall('goPortal');
    snap = await waitFor((s) => s.roomIndex === 4, 'enter rest room');
    snap = await waitFor((s) => s.state === 'upgrade', 'upgrade choice opens');
    check('rest room offers three unique upgrades', snap.upgradeOptions.length === 3 && new Set(snap.upgradeOptions).size === 3 && snap.visibleScreen === 'upgrade');
    check('six upgrades are in the pool', snap.upgradePool.length === 6 && new Set(snap.upgradePool).size === 6 && ['leech', 'adrenaline'].every((id) => snap.upgradePool.includes(id)));
    await screenshot('06-upgrade.png');

    // Pick the first card with the 1 key.
    await pressKey('Digit1', '1', 49);
    snap = await waitFor((s) => s.state === 'playing' && s.upgrades.length === 1, 'upgrade chosen');
    check('choosing an upgrade opens the portal', snap.portalActive === true);
    await sleep(300);
    await screenshot('07-rest-chosen.png');
    await sleep(500);
    await debugCall('goPortal');
    snap = await waitFor((s) => s.roomIndex === 5 && s.roomType === 'boss', 'enter boss room');
    check('boss room spawns the boss', snap.enemies.some((enemy) => enemy.type === 'boss'));
    await sleep(300);
    await screenshot('08-boss.png');

    // Trigger the phase-two transition through the debug damage helper.
    await debugCall('damageBoss', 130);
    let warning = await waitFor((s) => s.enemies.some((enemy) => enemy.type === 'boss' && enemy.warnTime > 0), 'boss warning starts');
    let warningBoss = warning.enemies.find((enemy) => enemy.type === 'boss');
    check('boss warning holds phase one and shows a banner', warningBoss.phase === 1 && warning.banner.includes('首领狂暴'), `phase=${warningBoss.phase}, banner=${warning.banner}`);
    const warningHp = warningBoss.hp;
    await debugCall('damageBoss', 30);
    snap = await snapshot();
    warningBoss = snap.enemies.find((enemy) => enemy.type === 'boss');
    check('boss is immune during the warning', warningBoss.hp === warningHp, `hp=${warningBoss.hp}`);
    snap = await waitFor((s) => s.enemies.some((enemy) => enemy.type === 'boss' && enemy.phase === 2), 'boss phase two');
    check('boss enters phase two and summons adds', snap.enemies.length >= 3);
    await sleep(240);
    await screenshot('09-boss-phase2.png');

    await debugCall('killAll');
    await waitFor((s) => s.portalActive && s.enemies.length === 0, 'boss defeated');
    await sleep(700);
    await debugCall('goPortal');
    snap = await waitFor((s) => s.state === 'victory', 'victory result');
    check('walking through the final portal wins the run', snap.visibleScreen === 'result');
    check('best time is recorded', Number.isFinite(snap.bestTimeMs) && snap.bestTimeMs > 0, `best=${snap.bestTimeMs}`);
    await screenshot('10-victory.png');

    // Retry button, pause flow, and defeat flow.
    await clickSelector('#btn-retry');
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 0 && s.hp === 5, 'retry starts a fresh run');
    check('retry button resets the run', snap.weapons.length === 1 && snap.upgrades.length === 0 && snap.kills === 0);

    await pressKey('Escape', 'Escape', 27);
    snap = await waitFor((s) => s.state === 'paused', 'pause with Escape');
    check('Escape pauses and shows pause screen', snap.visibleScreen === 'pause');
    await screenshot('11-pause.png');
    await pressKey('Escape', 'Escape', 27);
    snap = await waitFor((s) => s.state === 'playing', 'resume with Escape');
    check('Escape resumes the game', snap.visibleScreen === null);

    await debugCall('hurtPlayer', 99);
    snap = await waitFor((s) => s.state === 'defeat', 'defeat result');
    check('running out of HP shows the defeat screen', snap.visibleScreen === 'result');
    await screenshot('12-defeat.png');

    await clickSelector('#btn-title-result');
    snap = await waitFor((s) => s.state === 'title' && s.visibleScreen === 'title', 'return to title');
    check('return to title shows the title screen', await evaluate('!document.getElementById("btn-start").disabled'));

    // Reload to check that the best time persists in localStorage.
    await cdp.send('Page.navigate', { url: pageUrl });
    snap = await waitFor((s) => s.state === 'title' && s.sheetReady, 'title after reload', 20000);
    check('best time persists after reload', Number.isFinite(snap.bestTimeMs) && snap.bestTimeMs > 0);
    check('best time is shown on the title screen', await evaluate('document.getElementById("best-line").textContent.includes("最佳通关")'));

    // v0.2 mechanic checks in a fresh run.
    console.log('--- v0.2 mechanics checks ---');
    await clickSelector('#btn-start');
    let mechanicSnap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 0, 'v0.2 test run starts');
    check('fresh run starts with full health', mechanicSnap.hp === 5);
    await debugCall('teleport', 160, 180);
    await sleep(80);
    await keyDown('KeyD', 'd', 68);
    await sleep(400);
    await keyUp('KeyD', 'd', 68);
    await sleep(80);
    const baseSnap = await snapshot();
    const baseDistance = baseSnap.player.x - 160;
    check('baseline movement distance measured', baseDistance > 20, `dx=${baseDistance}`);
    await debugCall('teleport', 160, 180);
    await sleep(60);
    const grantedAdrenaline = await debugCall('grantUpgrade', 'adrenaline');
    await debugCall('hurtPlayer', 1);
    let boostSnap = await waitFor((s) => s.player.speedBoostTimer > 1.5, 'adrenaline start');
    check('adrenaline can be granted and triggers on damage', grantedAdrenaline === true && boostSnap.hp === 4 && boostSnap.player.speedBoostTimer > 1.5, `hp=${boostSnap.hp}, timer=${boostSnap.player.speedBoostTimer}`);
    await keyDown('KeyD', 'd', 68);
    await sleep(400);
    await keyUp('KeyD', 'd', 68);
    await sleep(80);
    const boostMoveSnap = await snapshot();
    const boostDistance = boostMoveSnap.player.x - 160;
    check('adrenaline raises movement speed', boostDistance > baseDistance * 1.15, `base=${baseDistance}, boost=${boostDistance}`);
    await sleep(2300);
    boostSnap = await snapshot();
    check('adrenaline boost expires after about two seconds', boostSnap.player.speedBoostTimer === 0, `timer=${boostSnap.player.speedBoostTimer}`);

    await debugCall('goPortal');
    mechanicSnap = await waitFor((s) => s.roomIndex === 1, 'v0.2 test combat room');
    await debugCall('teleport', 130, 250);
    await sleep(60);
    const grantedLeech = await debugCall('grantUpgrade', 'leech');
    const leechBase = await snapshot();
    for (let i = 0; i < 5; i += 1) await debugCall('hitEnemy', 1);
    let leechSnap = await snapshot();
    check('leech counts damage hits', grantedLeech === true && leechSnap.leechHits === 5 && leechSnap.hp === leechBase.hp, `hits=${leechSnap.leechHits}, hp=${leechSnap.hp}`);
    await debugCall('hitEnemy', 1);
    leechSnap = await waitFor((s) => s.leechHits === 0, 'leech heal on sixth hit');
    check('sixth hit heals one HP', leechSnap.hp === leechBase.hp + 1, `hp ${leechBase.hp} -> ${leechSnap.hp}`);

    if (exceptions.length || consoleErrors.length || logErrors.length || badResponses.length) {
      throw new Error(
        `Browser errors detected:\n${[...exceptions, ...consoleErrors, ...logErrors, ...badResponses.map((line) => `HTTP ${line}`)].join('\n')}`
      );
    }
    console.log('PASS no JavaScript exceptions, console errors, or failed network responses');
    console.log('ALL CHECKS PASSED');
  } catch (err) {
    try {
      await screenshot('failure.png');
      console.error('STATE AT FAILURE:', JSON.stringify(await snapshot(), null, 2));
    } catch (secondary) {
      // Ignore failure-dump errors.
    }
    throw err;
  } finally {
    try {
      cdp.ws.close();
    } catch (err) {
      // Ignore.
    }
  }
}

main()
  .catch((err) => {
    console.error(err.stack || err.message || String(err));
    console.error('EDGE LOG TAIL:', edgeLog.slice(-1500));
    process.exitCode = 1;
  })
  .finally(async () => {
    await sleep(250);
    stopEdge();
    try {
      rmSync(profileDir, { recursive: true, force: true });
    } catch (err) {
      // Profile cleanup is best effort.
    }
  });
