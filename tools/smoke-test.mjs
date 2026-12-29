// End-to-end smoke test for the v0.5 three-room elemental run.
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
    check('v0.5 three-room label is shown', await evaluate('document.querySelector("#screen-title .eyebrow").textContent.includes("v0.5")'));
    check('title background art is wired in', await evaluate('getComputedStyle(document.getElementById("screen-title")).backgroundImage.includes("title-bg.png")'));
    check('fusion pixel font is available', await evaluate('document.fonts.check(\'12px "Fusion Pixel 12"\')'));
    check('title advertises the active skill key', await evaluate('document.querySelector(".control-grid").textContent.includes("星辉新星")'));
    check('title lists the weapon-switch key', await evaluate('document.querySelector(".control-grid").textContent.includes("换武器")'));
    check('title no longer advertises chest interaction', await evaluate('!document.querySelector(".control-grid").textContent.includes("互动")'));
    await screenshot('01-title.png');

    // Mute toggle through the title button.
    await clickSelector('#btn-mute-title');
    snap = await waitFor((s) => s.muted === true, 'mute enabled');
    check('mute button turns sound off', await evaluate('document.getElementById("btn-mute-title").textContent === "音效：关"'));
    await clickSelector('#btn-mute-title');
    snap = await waitFor((s) => s.muted === false, 'mute disabled');
    check('mute button turns sound back on', await evaluate('document.getElementById("btn-mute-title").textContent === "音效：开"'));

    // Start the three-room elemental trial.
    await clickSelector('#btn-start');
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 0, 'game starts');
    check('start opens the first of three rooms', snap.roomTitle === '余烬前庭' && snap.roomType === 'combat' && snap.roomCount === 3 && snap.theme === 'fire' && snap.hp === 5);
    check('both weapons are available from the start', snap.weapons.length === 2 && snap.weapons.includes('staff') && snap.weapons.includes('scatter'));
    check('fire room spawns two slimes, a bat and a fire caster', snap.enemies.length === 4 && snap.enemies.filter((e) => e.type === 'slime').length === 2 && snap.enemies.filter((e) => e.type === 'bat').length === 1 && snap.enemies.filter((e) => e.type === 'fireImp').length === 1 && snap.waveActive === true);
    check('boss is not in the first room', snap.bossSpawned === false && snap.enemies.every((e) => e.type !== 'boss'));
    await debugCall('setInvuln', 30);
    await sleep(220);
    await screenshot('02-fire-room.png');

    // Fire caster AI: a readable wind-up followed by a projectile.
    let caster = await waitFor((s) => s.enemies.some((e) => e.type === 'fireImp' && e.castTime > 0), 'fire caster begins its wind-up', 6000);
    const fireCaster = caster.enemies.find((e) => e.type === 'fireImp');
    check('fire caster has a readable wind-up', fireCaster.castMax >= 0.5 && fireCaster.element === 'fire');
    await waitFor((s) => s.bullets > 0, 'fire caster shoots a projectile', 3000);
    check('fire casters shoot projectiles', true);

    // Movement, dash and weapon switching.
    snap = await waitFor((s) => s.state === 'playing', 'still playing after fire caster cast');
    const xBefore = snap.player.x;
    await keyDown('KeyD', 'd', 68);
    await sleep(320);
    await keyUp('KeyD', 'd', 68);
    snap = await waitFor((s) => s.state === 'playing', 'still playing after moving');
    check('WASD moves the player', snap.player.x > xBefore + 10, `x ${xBefore} -> ${snap.player.x}`);

    await pressKey('Space', ' ', 32);
    await sleep(90);
    snap = await waitFor((s) => s.state === 'playing', 'still playing after dash');
    check('Space starts a dash and cooldown', snap.player.dashCd > 0.2, `dashCd=${snap.player.dashCd}`);

    await pressKey('KeyQ', 'q', 81);
    snap = await waitFor((s) => s.weaponIndex === 1, 'scatter selected');
    check('Q switches to the second weapon', snap.weapons[1] === 'scatter');
    await pressKey('KeyQ', 'q', 81);
    snap = await waitFor((s) => s.weaponIndex === 0, 'staff selected again');
    check('Q switches back to the staff', snap.weapons[0] === 'staff');

    // Active skill with E.
    snap = await snapshot();
    const skillTarget = snap.enemies.find((e) => e.type === 'slime') || snap.enemies[0];
    const killsBeforeSkill = snap.kills;
    await debugCall('teleport', skillTarget.x - 12, skillTarget.y + 8);
    await sleep(50);
    await pressKey('KeyE', 'e', 69);
    await screenshot('03-skill-nova.png');
    snap = await waitFor((s) => s.player.skillCd > 0, 'E casts the nova skill');
    check('E casts the nova skill and kills a nearby enemy', snap.kills > killsBeforeSkill, `kills ${killsBeforeSkill}->${snap.kills}`);
    check('skill kills refund cooldown', snap.player.skillCd > 0 && snap.player.skillCd < 7.5, `skillCd=${snap.player.skillCd}`);
    await debugCall('setHp', 5);

    // Clear the fire room and open the portal.
    await debugCall('killAll');
    snap = await waitFor((s) => s.waveActive === false && s.portalActive === true, 'fire room cleared');
    check('clearing the fire room opens the portal', snap.portalActive === true && snap.enemies.length === 0);

    // Controlled status tests in the now-empty room.
    await debugCall('setInvuln', 0);
    await waitFor((s) => s.player.invuln <= 0 && s.player.burnTimer <= 0 && s.player.slowTimer <= 0, 'player clean for status tests', 5000);
    await debugCall('setHp', 5);

    await debugCall('teleport', 180, 270);
    await sleep(120);
    let startX = (await snapshot()).player.x;
    await keyDown('KeyD', 'd', 68);
    await sleep(300);
    await keyUp('KeyD', 'd', 68);
    let endX = (await waitFor((s) => s.state === 'playing', 'still playing after baseline move')).player.x;
    const normalDx = endX - startX;
    check('normal movement baseline measured', normalDx > 24, `dx=${normalDx}`);

    await debugCall('teleport', 180, 270);
    await sleep(120);
    await debugCall('shootPlayer', 'ice', 220);
    snap = await waitFor((s) => s.player.slowTimer > 0, 'ice bullet applies slow', 3000);
    check('ice hit applies a slow debuff', snap.player.slowTimer > 1.0, `slow=${snap.player.slowTimer}`);
    startX = snap.player.x;
    await keyDown('KeyD', 'd', 68);
    await sleep(300);
    await keyUp('KeyD', 'd', 68);
    endX = (await waitFor((s) => s.state === 'playing', 'still playing while slowed')).player.x;
    const slowDx = endX - startX;
    check('slow reduces movement speed', slowDx < normalDx * 0.82, `normal=${normalDx}, slow=${slowDx}`);

    await waitFor((s) => s.player.invuln <= 0 && s.player.slowTimer <= 0, 'player clean for burn test', 5000);
    await debugCall('setHp', 5);
    const hpBeforeBurn = (await snapshot()).hp;
    await debugCall('shootPlayer', 'fire', 220);
    snap = await waitFor((s) => s.player.burnTimer > 0, 'fire bullet applies burn', 3000);
    const hpAfterFireHit = snap.hp;
    check('fire hit applies burn', snap.player.burnTimer > 1.2, `burn=${snap.player.burnTimer}`);
    check('fire bullet damages the player', hpAfterFireHit < hpBeforeBurn, `hp ${hpBeforeBurn}->${hpAfterFireHit}`);
    snap = await waitFor((s) => s.player.burnTimer <= 0, 'burn expires', 3500);
    check('burn expires after one damage tick', snap.hp === hpAfterFireHit - 1, `hp ${hpAfterFireHit}->${snap.hp}`);
    await debugCall('setHp', 5);

    // Enter room two: ice corridor.
    await debugCall('goPortal');
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 1, 'enter ice room', 4000);
    check('second room is the ice corridor', snap.roomTitle === '霜封回廊' && snap.roomType === 'combat' && snap.theme === 'ice');
    check('ice room spawns two ice casters and two bats', snap.enemies.length === 4 && snap.enemies.filter((e) => e.type === 'iceMage').length === 2 && snap.enemies.filter((e) => e.type === 'bat').length === 2);
    await debugCall('setInvuln', 30);
    await sleep(250);
    await screenshot('04-ice-room.png');
    caster = await waitFor((s) => s.enemies.some((e) => e.type === 'iceMage' && e.castTime > 0), 'ice caster begins its wind-up', 6000);
    const iceCaster = caster.enemies.find((e) => e.type === 'iceMage');
    check('ice caster has a readable wind-up', iceCaster.castMax >= 0.6 && iceCaster.element === 'ice');
    await debugCall('killAll');
    snap = await waitFor((s) => s.portalActive === true, 'ice room cleared');
    check('clearing the ice room opens the portal', snap.portalActive === true);

    // Enter room three: boss throne.
    await debugCall('goPortal');
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 2, 'enter boss room', 4000);
    check('third room is the boss throne', snap.roomTitle === '深渊王座' && snap.roomType === 'boss' && snap.theme === 'boss');
    check('boss room starts with a four-enemy advance wave', snap.enemies.length === 4 && snap.bossSpawned === false && snap.waveActive === true);
    await debugCall('setInvuln', 30);
    await debugCall('killAll');
    snap = await waitFor((s) => s.bossSpawned && s.enemies.some((e) => e.type === 'boss'), 'boss enters', 5000);
    const bossSnap = snap.enemies.find((e) => e.type === 'boss');
    check('boss enters with the new 280 HP phase-one pool', bossSnap.hp === 280 && bossSnap.phase === 1);
    await sleep(200);
    await screenshot('05-boss.png');

    await debugCall('damageBoss', 141);
    let warning = await waitFor((s) => s.enemies.some((e) => e.type === 'boss' && e.warnTime > 0), 'boss warning starts');
    let warningBoss = warning.enemies.find((e) => e.type === 'boss');
    check('boss warning holds phase one and shows the warning banner', warningBoss.phase === 1 && warning.banner.includes('首领狂暴'), `phase=${warningBoss.phase}, banner=${warning.banner}`);
    const warningHp = warningBoss.hp;
    await debugCall('damageBoss', 30);
    snap = await snapshot();
    warningBoss = snap.enemies.find((e) => e.type === 'boss');
    check('boss is immune during the warning', warningBoss.hp === warningHp, `hp=${warningBoss.hp}`);
    await screenshot('06-boss-warning.png');
    snap = await waitFor((s) => s.enemies.some((e) => e.type === 'boss' && e.phase === 2), 'boss phase two');
    check('boss enters phase two and summons adds', snap.enemies.length >= 3);
    const hazardSnap = await waitFor((s) => s.hazards.length > 0, 'boss lightning hazards appear', 5000);
    check('phase-two boss creates lightning telegraphs', hazardSnap.hazards.length > 0 && hazardSnap.hazards.some((h) => h.element === 'shock'));
    await screenshot('07-boss-phase2.png');

    // Kill the boss; the demo should show the victory result.
    await debugCall('killAll');
    snap = await waitFor((s) => s.state === 'victory', 'victory result', 6000);
    check('defeating the three-room boss shows the victory result', snap.visibleScreen === 'result');
    check('victory copy refers to the three-room trial', await evaluate('(() => { const t = document.getElementById("result-subtitle").textContent; return t.includes("三关元素试炼") || t.includes("新的最快通关纪录"); })()'));
    check('best time is recorded', Number.isFinite(snap.bestTimeMs) && snap.bestTimeMs > 0, `best=${snap.bestTimeMs}`);
    await screenshot('08-victory.png');

    // Retry resets the run.
    await clickSelector('#btn-retry');
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 0 && s.hp === 5, 'retry starts a fresh run');
    check('retry resets to the fire room with a fresh run', snap.kills === 0 && snap.weapons.length === 2 && snap.waveActive === true && snap.enemies.length === 4 && snap.roomCount === 3);

    // Pause and resume.
    await evaluate('document.activeElement && document.activeElement.blur()');
    await pressKey('Escape', 'Escape', 27);
    snap = await waitFor((s) => s.state === 'paused', 'pause with Escape');
    check('Escape pauses and shows the pause screen', snap.visibleScreen === 'pause');
    await screenshot('09-pause.png');
    await pressKey('Escape', 'Escape', 27);
    snap = await waitFor((s) => s.state === 'playing', 'resume with Escape');
    check('Escape resumes the game', snap.visibleScreen === null);

    // Defeat flow.
    await debugCall('setInvuln', 0);
    await debugCall('hurtPlayer', 99);
    snap = await waitFor((s) => s.state === 'defeat', 'defeat result');
    check('running out of HP shows the defeat screen', snap.visibleScreen === 'result');
    check('defeat copy points at the first room', await evaluate('document.getElementById("result-subtitle").textContent === "你倒在了第 1 关 · 余烬前庭。"'));
    await screenshot('10-defeat.png');

    await clickSelector('#btn-title-result');
    await waitFor((s) => s.state === 'title' && s.visibleScreen === 'title', 'return to title');
    check('return to title shows the title screen', await evaluate('!document.getElementById("btn-start").disabled'));

    // Reload to verify the best time persists in localStorage.
    await cdp.send('Page.navigate', { url: pageUrl });
    snap = await waitFor((s) => s.state === 'title' && s.sheetReady, 'title after reload', 20000);
    check('best time persists after reload', Number.isFinite(snap.bestTimeMs) && snap.bestTimeMs > 0);
    check('best time is shown on the title screen', await evaluate('document.getElementById("best-line").textContent.includes("最佳通关")'));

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
