// End-to-end smoke test for the v0.7 three-room elite/chest/talent/melee run.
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

  async function moveMouseGame(gx, gy) {
    const point = await gameToClient(gx, gy);
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: point.x,
      y: point.y,
      button: 'none',
      buttons: 0,
    });
  }

  async function mouseDownGame(gx, gy) {
    const point = await gameToClient(gx, gy);
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: point.x,
      y: point.y,
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
  }

  async function mouseUpGame(gx, gy) {
    const point = await gameToClient(gx, gy);
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: point.x,
      y: point.y,
      button: 'left',
      buttons: 0,
      clickCount: 1,
    });
  }

  const debugCall = (method, ...args) =>
    evaluate(`window.__microDungeonDebug[${JSON.stringify(method)}](${args.map((arg) => JSON.stringify(arg)).join(', ')})`);

  try {
    let snap = await waitFor((s) => s.state === 'title' && s.sheetReady, 'title screen ready', 20000);
    await evaluate('window.localStorage.clear()');
    await cdp.send('Page.navigate', { url: pageUrl });
    snap = await waitFor((s) => s.state === 'title' && s.sheetReady, 'title screen ready after storage reset', 20000);

    check('title screen ready', snap.visibleScreen === 'title');
    check('start button enabled', await evaluate('!document.getElementById("btn-start").disabled'));
    check('talent button enabled', await evaluate('!document.getElementById("btn-talent-title").disabled'));
    check('v0.7 three-room label is shown', await evaluate('document.querySelector("#screen-title .eyebrow").textContent.includes("v0.7")'));
    check('title background art is wired in', await evaluate('getComputedStyle(document.getElementById("screen-title")).backgroundImage.includes("title-bg.png")'));
    check('fusion pixel font is available', await evaluate('document.fonts.check(\'12px "Fusion Pixel 12"\')'));
    check('title advertises the active skill key', await evaluate('document.querySelector(".control-grid").textContent.includes("星辉新星")'));
    check('title lists the weapon-switch key', await evaluate('document.querySelector(".control-grid").textContent.includes("换武器")'));
    check('title no longer advertises a separate chest interact key', await evaluate('!document.querySelector(".control-grid").textContent.includes("互动")'));
    check('title meta line starts with an empty lobby wallet', await evaluate('document.getElementById("meta-line").textContent.includes("大厅金币 0")'));

    // Mute toggle through the title button.
    await clickSelector('#btn-mute-title');
    snap = await waitFor((s) => s.muted === true, 'mute enabled');
    check('mute button turns sound off', await evaluate('document.getElementById("btn-mute-title").textContent === "音效：关"'));
    await clickSelector('#btn-mute-title');
    snap = await waitFor((s) => s.muted === false, 'mute disabled');
    check('mute button turns sound back on', await evaluate('document.getElementById("btn-mute-title").textContent === "音效：开"'));

    // Lobby talent screen opens and closes before there is anything to spend.
    await clickSelector('#btn-talent-title');
    snap = await waitFor((s) => s.visibleScreen === 'talent', 'talent screen opens');
    check('talent screen shows an empty wallet with disabled purchases', await evaluate('document.getElementById("talent-coins").textContent === "0" && document.getElementById("talent-points").textContent === "0" && document.getElementById("btn-talent-hp").disabled && document.getElementById("btn-talent-speed").disabled && document.getElementById("btn-talent-attack").disabled && document.getElementById("btn-talent-skill").disabled && document.getElementById("btn-talent-wealth").disabled && document.getElementById("btn-buy-point").disabled'));
    await pressKey('Escape', 'Escape', 27);
    snap = await waitFor((s) => s.state === 'title' && s.visibleScreen === 'title', 'talent screen closes with Escape');

    // Start the v0.7 run.
    await clickSelector('#btn-start');
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 0, 'game starts');
    check('start opens the fire courtyard with three rooms total', snap.roomTitle === '余烬前庭' && snap.roomType === 'combat' && snap.roomCount === 3 && snap.theme === 'fire' && snap.hp === 5 && snap.maxHp === 5);
    check('player starts with the staff and the trial sword', snap.weapons.length === 2 && snap.weapons[0] === 'staff' && snap.weapons[1] === 'sword' && snap.weaponIndex === 0);
    check('fire room has more enemies and one elite', snap.enemies.length === 7 && snap.enemies.filter((e) => e.type === 'slime').length === 3 && snap.enemies.filter((e) => e.type === 'bat').length === 2 && snap.enemies.filter((e) => e.type === 'fireImp').length === 2 && snap.enemies.filter((e) => e.elite).length === 1);
    const eliteFire = snap.enemies.find((e) => e.type === 'fireImp' && e.elite);
    const normalFire = snap.enemies.find((e) => e.type === 'fireImp' && !e.elite);
    check('elite fire caster is larger and tougher', Boolean(eliteFire) && Boolean(normalFire) && eliteFire.artScale > 1.3 && eliteFire.maxHp === normalFire.maxHp * 2, `elite=${JSON.stringify(eliteFire)}, normal=${JSON.stringify(normalFire)}`);
    check('boss is not in the first room', snap.bossSpawned === false && snap.enemies.every((e) => e.type !== 'boss'));
    await debugCall('setInvuln', 30);
    await sleep(220);
    await screenshot('03-fire-room.png');

    // The trial sword is a real melee attack: no player projectile, close-range kill.
    await pressKey('KeyQ', 'q', 81);
    snap = await waitFor((s) => s.weaponIndex === 1, 'Q equips the trial sword');
    check('Q equips the starting sword', snap.weapons[snap.weaponIndex] === 'sword');
    const meleeTarget = snap.enemies.find((e) => e.type === 'slime') || snap.enemies[0];
    await debugCall('teleport', meleeTarget.x - 26, meleeTarget.y + 2);
    await sleep(60);
    await moveMouseGame(meleeTarget.x, meleeTarget.y);
    snap = await snapshot();
    const killsBeforeMelee = snap.kills;
    await mouseDownGame(meleeTarget.x, meleeTarget.y);
    await sleep(70);
    await screenshot('04-sword-slash.png');
    await sleep(20);
    await mouseUpGame(meleeTarget.x, meleeTarget.y);
    snap = await waitFor((s) => s.kills > killsBeforeMelee, 'the sword kills a target at close range', 1800);
    check('sword melee kills without spawning a player projectile', snap.kills > killsBeforeMelee && snap.playerBullets === 0, `kills=${snap.kills}, playerBullets=${snap.playerBullets}`);
    await pressKey('KeyQ', 'q', 81);
    await waitFor((s) => s.weaponIndex === 0, 'Q returns to the staff');
    await debugCall('teleport', 320, 255);

    // Elite casters fire wider fans than their normal versions.
    let cast = await debugCall('castFirstCaster', true, 'fireImp');
    check('elite fire caster fires a three-shot fan', cast && cast.created === 3, JSON.stringify(cast));
    cast = await debugCall('castFirstCaster', false, 'fireImp');
    check('normal fire caster fires one shot', cast && cast.created === 1, JSON.stringify(cast));

    // Fire caster AI: a readable wind-up followed by a projectile.
    let caster = await waitFor((s) => s.enemies.some((e) => (e.type === 'fireImp' || e.type === 'iceMage') && e.castTime > 0), 'fire caster begins its wind-up', 6000);
    const fireCaster = caster.enemies.find((e) => e.type === 'fireImp');
    check('fire caster has a readable wind-up', fireCaster.castMax >= 0.5 && fireCaster.element === 'fire');
    await waitFor((s) => s.bullets > 0, 'fire caster shoots a projectile', 3000);
    check('fire casters shoot projectiles', true);

    // Movement and dash.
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

    // Active skill with E, before any chest exists.
    snap = await snapshot();
    const skillTarget = snap.enemies.find((e) => e.type === 'slime') || snap.enemies[0];
    const killsBeforeSkill = snap.kills;
    await debugCall('teleport', skillTarget.x - 12, skillTarget.y + 8);
    await sleep(50);
    await pressKey('KeyE', 'e', 69);
    await screenshot('05-skill-nova.png');
    snap = await waitFor((s) => s.player.skillCd > 0, 'E casts the nova skill');
    check('E casts the nova skill and kills a nearby enemy', snap.kills > killsBeforeSkill, `kills ${killsBeforeSkill}->${snap.kills}`);
    check('skill kills refund cooldown', snap.player.skillCd > 0 && snap.player.skillCd < 7.5, `skillCd=${snap.player.skillCd}`);

    // Clear the fire room: heal, chest, coin pickup and chest opening.
    await debugCall('setHp', 4);
    await debugCall('killAll');
    snap = await waitFor((s) => s.chestSpawned && s.enemies.length === 0, 'first settlement chest appears', 5000);
    check('clearing a combat room spawns a chest instead of a portal', snap.chestSpawned === true && snap.chestOpened === false && snap.portalActive === false && snap.roomCleared === true);
    check('clearing a combat room heals one HP', snap.hp === 5, `hp=${snap.hp}`);
    snap = await waitFor((s) => s.coinDrops.length > 0, 'enemies drop coins', 3000);
    const looseCoin = snap.coinDrops[0];
    const metaBeforePickup = snap.meta.coins;
    await debugCall('teleport', looseCoin.x, looseCoin.y);
    snap = await waitFor((s) => s.meta.coins > metaBeforePickup, 'a coin pickup is banked to the lobby wallet', 4000);
    check('picking up a coin increases the run and lobby totals', snap.coins > 0 && snap.meta.coins > metaBeforePickup);

    await debugCall('teleport', 320, 196);
    await sleep(200);
    await screenshot('06-chest-closed.png');

    await debugCall('setSkillCooldown', 0);
    await debugCall('teleport', 180, 260);
    await sleep(100);
    await pressKey('KeyE', 'e', 69);
    snap = await waitFor((s) => s.player.skillCd > 0 && s.player.novaTimer > 0, 'E away from the chest casts the skill');
    check('E away from the chest leaves it closed', snap.chestOpened === false);
    await waitFor((s) => s.player.novaTimer <= 0, 'nova visual expires', 2000);

    await debugCall('setSkillCooldown', 0);
    await debugCall('teleport', 320, 174);
    await sleep(100);
    const beforeChest = await snapshot();
    await pressKey('KeyE', 'e', 69);
    snap = await waitFor((s) => s.chestOpened === true, 'E opens the settlement chest');
    check('E near the chest opens it without casting the skill', snap.chestOpened === true && snap.player.skillCd === 0, `skillCd=${snap.player.skillCd}`);
    check('chest grants a third distinct weapon', snap.weapons.length === 3 && new Set(snap.weapons).size === 3 && snap.weapons.includes('staff') && snap.weapons.includes('sword'));
    check('chest grants coins and banks them to the lobby', snap.coins >= beforeChest.coins + 25 && snap.meta.coins >= beforeChest.meta.coins + 25);
    await screenshot('07-chest-open.png');

    snap = await waitFor((s) => s.state === 'upgrade', 'first bonus choice opens', 5000);
    check('first bonus choice offers three unique options not yet taken', snap.upgradeOptions.length === 3 && new Set(snap.upgradeOptions).size === 3 && snap.upgradeOptions.every((id) => !snap.upgrades.includes(id)));
    check('first bonus screen is labeled for room one', await evaluate('document.getElementById("upgrade-subtitle").textContent.includes("第 1 关")'));
    await screenshot('08-upgrade.png');
    const chosenFirst = snap.upgradeOptions[0];
    await pressKey('Digit1', '1', 49);
    snap = await waitFor((s) => s.state === 'playing' && s.upgrades.includes(chosenFirst), 'first room bonus is applied');
    check('the chosen room bonus is recorded', snap.upgrades.length === 1);
    snap = await waitFor((s) => s.portalActive === true, 'portal opens after the first bonus', 3000);
    check('portal opens after the chest bonus', snap.portalActive === true);

    check('the new chest weapon is auto-equipped', snap.weaponIndex === 2 && snap.weapons[2] !== 'staff');
    await pressKey('KeyQ', 'q', 81);
    snap = await waitFor((s) => s.weaponIndex === 0, 'Q switches back to the staff');
    check('Q switches back to the staff', snap.weaponIndex === 0 && snap.weapons[0] === 'staff');
    await pressKey('KeyQ', 'q', 81);
    await waitFor((s) => s.weaponIndex === 1, 'Q switches to the sword');
    await pressKey('KeyQ', 'q', 81);
    snap = await waitFor((s) => s.weaponIndex === 2, 'Q switches to the chest weapon');
    check('Q cycles through the sword to the chest weapon', snap.weaponIndex === 2 && snap.weapons[2] !== 'staff' && snap.weapons[2] !== 'sword');

    // Second room: ice corridor.
    await debugCall('goPortal');
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 1, 'enter ice room', 4000);
    check('second room is the ice corridor', snap.roomTitle === '霜封回廊' && snap.roomType === 'combat' && snap.theme === 'ice');
    check('ice room has three slimes, two bats, two ice casters and one elite', snap.enemies.length === 7 && snap.enemies.filter((e) => e.type === 'slime').length === 3 && snap.enemies.filter((e) => e.type === 'bat').length === 2 && snap.enemies.filter((e) => e.type === 'iceMage').length === 2 && snap.enemies.filter((e) => e.elite).length === 1);
    await debugCall('setInvuln', 30);
    await sleep(220);
    await screenshot('09-ice-room.png');
    const iceCast = await debugCall('castFirstCaster', true, 'iceMage');
    check('elite ice caster fires a five-shot fan', iceCast && iceCast.created === 5, JSON.stringify(iceCast));
    caster = await waitFor((s) => s.enemies.some((e) => e.type === 'iceMage' && e.castTime > 0), 'ice caster begins its wind-up', 6000);
    const iceCaster = caster.enemies.find((e) => e.type === 'iceMage');
    check('ice caster has a readable wind-up', iceCaster.castMax >= 0.6 && iceCaster.element === 'ice');

    await debugCall('killAll');
    snap = await waitFor((s) => s.chestSpawned && s.enemies.length === 0, 'second settlement chest appears', 5000);
    check('second combat room also ends in a chest', snap.chestSpawned === true && snap.chestOpened === false && snap.portalActive === false);
    const beforeSecondChest = await snapshot();
    await debugCall('teleport', 320, 174);
    await sleep(100);
    await pressKey('KeyE', 'e', 69);
    snap = await waitFor((s) => s.chestOpened === true, 'second chest opens');
    check('second chest grants a fourth distinct weapon and coins', snap.weapons.length === 4 && new Set(snap.weapons).size === 4 && snap.meta.coins > beforeSecondChest.meta.coins);
    snap = await waitFor((s) => s.state === 'upgrade', 'second bonus choice opens', 5000);
    check('second bonus choice also offers three fresh options', snap.upgradeOptions.length === 3 && new Set(snap.upgradeOptions).size === 3 && snap.upgradeOptions.every((id) => !snap.upgrades.includes(id)));
    await clickSelector('#upgrade-cards .upgrade-card');
    snap = await waitFor((s) => s.state === 'playing' && s.upgrades.length === 2, 'second room bonus is applied');
    await waitFor((s) => s.portalActive === true, 'portal opens after the second bonus', 3000);
    await debugCall('goPortal');

    // Third room: boss throne.
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 2, 'enter boss room', 4000);
    check('third room is the boss throne with a six-enemy advance wave', snap.roomTitle === '深渊王座' && snap.roomType === 'boss' && snap.theme === 'boss' && snap.enemies.length === 6 && snap.enemies.filter((e) => e.elite).length === 1);
    await debugCall('setInvuln', 30);
    await debugCall('killAll');
    snap = await waitFor((s) => s.bossSpawned && s.enemies.some((e) => e.type === 'boss'), 'boss enters', 5000);
    let bossSnap = snap.enemies.find((e) => e.type === 'boss');
    check('boss enters with the 280 HP phase-one pool', bossSnap.hp === 280 && bossSnap.phase === 1);
    await debugCall('setInvuln', 30);
    await debugCall('damageBoss', 141);
    const warning = await waitFor((s) => s.enemies.some((e) => e.type === 'boss' && e.warnTime > 0), 'boss warning starts');
    let warningBoss = warning.enemies.find((e) => e.type === 'boss');
    check('boss warning holds phase one and shows the banner', warningBoss.phase === 1 && warning.banner.includes('首领狂暴'), `phase=${warningBoss.phase}, banner=${warning.banner}`);
    const warningHp = warningBoss.hp;
    await debugCall('damageBoss', 30);
    snap = await snapshot();
    warningBoss = snap.enemies.find((e) => e.type === 'boss');
    check('boss is immune during the warning', warningBoss.hp === warningHp, `hp=${warningBoss.hp}`);
    await screenshot('10-boss-warning.png');
    snap = await waitFor((s) => s.enemies.some((e) => e.type === 'boss' && e.phase === 2), 'boss phase two');
    check('boss enters phase two and summons adds', snap.enemies.length >= 3);
    await debugCall('setInvuln', 30);
    const hazardSnap = await waitFor((s) => s.hazards.length > 0, 'boss lightning hazards appear', 5000);
    check('phase-two boss creates lightning telegraphs', hazardSnap.hazards.length > 0 && hazardSnap.hazards.some((h) => h.element === 'shock'));
    await screenshot('11-boss-phase2.png');

    // Boss death spawns the final chest instead of ending the run immediately.
    await debugCall('killAll');
    snap = await waitFor((s) => s.chestSpawned && s.enemies.length === 0, 'boss settlement chest appears', 6000);
    check('defeating the boss spawns the final chest before victory', snap.state === 'playing' && snap.chestSpawned === true && snap.chestOpened === false);
    const beforeBossChest = await snapshot();
    await debugCall('teleport', 320, 174);
    await sleep(100);
    await pressKey('KeyE', 'e', 69);
    snap = await waitFor((s) => s.chestOpened === true, 'boss chest opens');
    check('final chest grants the fifth distinct weapon and coins', snap.weapons.length === 5 && new Set(snap.weapons).size === 5 && snap.meta.coins > beforeBossChest.meta.coins);
    snap = await waitFor((s) => s.state === 'upgrade', 'final bonus choice opens', 5000);
    check('final bonus screen references the boss reward', await evaluate('document.getElementById("upgrade-subtitle").textContent.includes("深渊看守")'));
    await clickSelector('#upgrade-cards .upgrade-card');
    snap = await waitFor((s) => s.state === 'victory', 'victory result after final bonus', 5000);
    check('victory result screen is shown', snap.visibleScreen === 'result');
    check('victory subtitle notes the banked coins', await evaluate('document.getElementById("result-subtitle").textContent.includes("金币已存入大厅")'));
    check('result stats use the coin label', await evaluate('document.getElementById("result-stats").textContent.includes("金币")'));
    check('best time is recorded', Number.isFinite(snap.bestTimeMs) && snap.bestTimeMs > 0, `best=${snap.bestTimeMs}`);
    check('lobby wallet accumulated coins from the run', snap.meta.coins > 0, `wallet=${snap.meta.coins}`);
    await screenshot('12-victory.png');

    // Retry resets the run but keeps the lobby wallet.
    await clickSelector('#btn-retry');
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 0 && s.hp === 5, 'retry starts a fresh run');
    check('retry resets to the fire room with the staff and sword', snap.kills === 0 && snap.weapons.length === 2 && snap.weapons[0] === 'staff' && snap.weapons[1] === 'sword' && snap.enemies.length === 7 && snap.roomCount === 3 && snap.coins === 0);

    // Pause and resume.
    await evaluate('document.activeElement && document.activeElement.blur()');
    await pressKey('Escape', 'Escape', 27);
    snap = await waitFor((s) => s.state === 'paused', 'pause with Escape');
    check('Escape pauses and shows the pause screen', snap.visibleScreen === 'pause');
    await screenshot('13-pause.png');
    await pressKey('Escape', 'Escape', 27);
    snap = await waitFor((s) => s.state === 'playing', 'resume with Escape');
    check('Escape resumes the game', snap.visibleScreen === null);

    // Defeat flow.
    await debugCall('setInvuln', 0);
    await debugCall('hurtPlayer', 99);
    snap = await waitFor((s) => s.state === 'defeat', 'defeat result');
    check('running out of HP shows the defeat screen', snap.visibleScreen === 'result');
    check('defeat copy points at the first room', await evaluate('(() => { const t = document.getElementById("result-subtitle").textContent; return t.includes("第 1 关") && t.includes("余烬前庭"); })()'));
    check('defeat result also shows the coin stat', await evaluate('document.getElementById("result-stats").textContent.includes("金币")'));
    await screenshot('14-defeat.png');

    await clickSelector('#btn-title-result');
    await waitFor((s) => s.state === 'title' && s.visibleScreen === 'title', 'return to title');

    // Lobby talent purchases with a deterministic wallet.
    await debugCall('setMeta', { coins: 400, points: 0, hpRanks: 0, speedRanks: 0, attackRanks: 0, skillRanks: 0, wealthRanks: 0 });
    await clickSelector('#btn-talent-title');
    snap = await waitFor((s) => s.visibleScreen === 'talent', 'talent screen opens for purchases');
    check('talent wallet starts at 400 coins', await evaluate('document.getElementById("talent-coins").textContent === "400" && document.getElementById("talent-points").textContent === "0"'));
    for (let i = 0; i < 10; i += 1) {
      await clickSelector('#btn-buy-point');
      await waitFor((s) => s.meta.points === i + 1, `talent point ${i + 1} purchased`);
    }
    snap = await snapshot();
    check('coin exchange converts ten talent points', snap.meta.coins === 0 && snap.meta.points === 10);
    check('exchange button disables once fewer than 40 coins remain', await evaluate('document.getElementById("btn-buy-point").disabled'));
    for (const [button, key] of [
      ['#btn-talent-hp', 'hpRanks'],
      ['#btn-talent-speed', 'speedRanks'],
      ['#btn-talent-attack', 'attackRanks'],
      ['#btn-talent-skill', 'skillRanks'],
      ['#btn-talent-wealth', 'wealthRanks'],
    ]) {
      for (let rank = 1; rank <= 2; rank += 1) {
        await clickSelector(button);
        await waitFor((s) => s.meta[key] === rank, `${key} rank ${rank}`);
      }
    }
    snap = await snapshot();
    check('ten points buy two ranks in each of the five talents', snap.meta.hpRanks === 2 && snap.meta.speedRanks === 2 && snap.meta.attackRanks === 2 && snap.meta.skillRanks === 2 && snap.meta.wealthRanks === 2 && snap.meta.points === 0);
    check('max-rank talent buttons are disabled and labeled', await evaluate('["btn-talent-hp", "btn-talent-speed", "btn-talent-attack", "btn-talent-skill", "btn-talent-wealth"].every((id) => { const b = document.getElementById(id); return b.disabled && b.textContent === "已满级"; })'));
    await screenshot('02-talent.png');
    await clickSelector('#btn-talent-close');
    snap = await waitFor((s) => s.state === 'title' && s.visibleScreen === 'title', 'talent shop closes');
    check('title wallet line reflects purchases', await evaluate('document.getElementById("meta-line").textContent.includes("金币 0") && document.getElementById("meta-line").textContent.includes("天赋点 0")'));

    await clickSelector('#btn-start');
    snap = await waitFor((s) => s.state === 'playing' && s.roomIndex === 0, 'talent-boosted run starts');
    check('talent upgrades raise starting max HP to 7', snap.maxHp === 7 && snap.hp === 7, `hp=${snap.hp}/${snap.maxHp}`);
    check('talent upgrades add +4% movement speed', Math.abs(snap.speedMult - 1.04) < 0.0001, `speedMult=${snap.speedMult}`);
    check('attack-speed talent gives +8% attack speed', Math.abs(snap.attackSpeedMult - 1.08) < 0.0001, `attackSpeedMult=${snap.attackSpeedMult}`);
    check('focus talent shortens the nova cooldown to 6.75s', Math.abs(snap.skill.cooldownEffective - 6.75) < 0.0001, `cooldown=${snap.skill.cooldownEffective}`);
    check('lucky talent adds +12% coin gain', Math.abs(snap.coinGainMult - 1.12) < 0.0001, `coinGain=${snap.coinGainMult}`);
    const gainedCoins = await debugCall('addCoins', 10);
    snap = await snapshot();
    check('coin-gain multiplier applies to banked coins', gainedCoins === 11 && snap.coins === 11 && snap.meta.coins === 11, `gained=${gainedCoins}, run=${snap.coins}, wallet=${snap.meta.coins}`);

    // Reload to verify both the best time and lobby progression persist.
    await cdp.send('Page.navigate', { url: pageUrl });
    snap = await waitFor((s) => s.state === 'title' && s.sheetReady, 'title after reload', 20000);
    check('best time persists after reload', Number.isFinite(snap.bestTimeMs) && snap.bestTimeMs > 0);
    check('best time is shown on the title screen', await evaluate('document.getElementById("best-line").textContent.includes("最佳通关")'));
    check('lobby wallet and talent ranks persist after reload', snap.meta.coins === 11 && snap.meta.points === 0 && snap.meta.hpRanks === 2 && snap.meta.speedRanks === 2 && snap.meta.attackRanks === 2 && snap.meta.skillRanks === 2 && snap.meta.wealthRanks === 2);
    check('reloaded title wallet line reflects saved progress', await evaluate('document.getElementById("meta-line").textContent.includes("金币 11")'));
    await clickSelector('#btn-talent-title');
    await waitFor((s) => s.visibleScreen === 'talent', 'talent screen reopens after reload');
    check('reloaded talent screen shows saved ranks', await evaluate('["talent-hp-rank", "talent-speed-rank", "talent-attack-rank", "talent-skill-rank", "talent-wealth-rank"].every((id) => document.getElementById(id).textContent === "2 / 2")'));
    await pressKey('Escape', 'Escape', 27);
    await waitFor((s) => s.visibleScreen === 'title', 'talent screen closes after reload');
    await screenshot('01-title.png');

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
