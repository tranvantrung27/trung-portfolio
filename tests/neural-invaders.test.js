import assert from 'node:assert/strict';
import test from 'node:test';
import { NeuralInvaders } from '../js/games/NeuralInvaders.js';
import { getBossPhase } from '../js/games/neural-invaders/bosses.js';

function createStubContext() {
  return {
    save() {},
    restore() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    rect() {},
    clip() {},
    arc() {},
    fill() {},
    stroke() {},
    fillText() {},
    measureText(text) { return { width: text.length * 8 }; },
  };
}

function newGame() {
  const game = new NeuralInvaders({ width: 512, height: 512, getContext: createStubContext });
  game.start();
  return game;
}

test('only the ready EMP prompt pulses and the normal hint returns after firing', () => {
  const game = newGame();
  const labels = [];
  game.ctx.fillText = (text) => labels.push([text, game.ctx.fillStyle]);
  game.empCharge = 100;
  game.renderFooter();
  game.empReadyElapsed = 0.6;
  game.renderFooter();

  assert.equal(labels[0][0], '↑ EMP READY');
  assert.equal(labels[2][0], '↑ EMP READY');
  assert.notEqual(labels[0][1], labels[2][1]);
  assert.deepEqual(labels[1], labels[3]);

  game.triggerEmpNova();
  labels.length = 0;
  game.renderFooter();
  assert.match(labels[0][0], /MOVE/);
  assert.doesNotMatch(labels[0][0], /READY/);
});

test('ship moves with held arrow keys and fires laser bolts with Space', () => {
  const game = newGame();
  const startX = game.ship.x;

  game.onKeyDown('ArrowRight');
  game.update(0.04);
  assert.ok(game.ship.x > startX);
  game.onKeyUp('ArrowRight');

  game.onKeyDown('Space');
  assert.equal(game.playerBullets.length, 1);
  const bulletY = game.playerBullets[0].y;
  game.update(0.03);
  assert.ok(game.playerBullets[0].y < bulletY);
});

test('destroying enemies awards combo-scaled points and clears the wave', () => {
  const game = newGame();
  const totalEnemies = game.enemies.length;
  assert.equal(totalEnemies, 18); // Wave 1 warm-up: 3x6 gentle formation

  while (game.enemies.length > 0) {
    const target = game.enemies[0];
    target.hp = 1;
    game.damageEnemy(0);
  }

  assert.ok(game.score > totalEnemies * 100);
  assert.equal(game.state, 'wave-clear');
  for (let step = 0; step < 25; step++) {
    game.update(0.05);
  }
  assert.equal(game.wave, 2);
  assert.equal(game.state, 'playing');
  assert.equal(game.enemies.length, 28); // Wave 2 ramps up to 4x7
});

test('Wave 3 spawns FIREWALL CORE with Grid Lasers and Thermal Surge enrage', () => {
  const game = newGame();
  game.wave = 3;
  game.spawnWave();
  assert.equal(game.boss.id, 'firewall-core');
  assert.equal(game.boss.name, 'FIREWALL CORE');
  assert.ok(game.boss.introTimer > 0);
  game.boss.introTimer = 0;

  // Grid laser spawns and transitions from telegraph -> active
  game.boss.gridTimer = 0.01;
  game.update(0.02);
  assert.equal(game.boss.gridLasers.length, 1);
  assert.equal(game.boss.gridLasers[0].state, 'telegraph');

  game.boss.hp = Math.floor(game.boss.maxHp * 0.6);
  game.boss.gridLasers = [];
  game.boss.gridTimer = 0;
  game.update(0.02);
  assert.equal(getBossPhase(game.boss), 2);
  assert.equal(game.boss.gridLasers.length, 2);

  game.boss.hp = Math.floor(game.boss.maxHp * 0.3);
  game.boss.gridLasers = [];
  game.boss.surgeTimer = 0.01;
  game.update(0.02);
  assert.equal(game.boss.announcedEnrage, true);
  assert.equal(game.boss.thermalWaves.length, 1);
  game.boss.thermalWaves = [];
  game.boss.gridTimer = 0;
  game.update(0.02);
  assert.equal(getBossPhase(game.boss), 3);
  assert.ok(game.boss.gridLasers[1].timer > game.boss.gridLasers[0].timer);

  game.boss.hp = 1;
  game.damageBoss();
  assert.equal(game.boss, null);
  assert.equal(game.state, 'wave-clear');
});

test('Wave 6 spawns HYDRA TWIN-TURRET with destructible 15-HP turrets and bouncing shots', () => {
  const game = newGame();
  game.wave = 6;
  game.spawnWave();
  assert.equal(game.boss.id, 'hydra-twin-turret');
  assert.equal(game.boss.parts.length, 2);
  assert.equal(game.boss.parts[0].hp, 15);
  game.boss.introTimer = 0;
  const coreHp = game.boss.hp;
  game.damageBoss(5);
  assert.equal(game.boss.hp, coreHp);
  game.boss.turretTimer = 0;
  game.update(0.02);
  assert.equal(game.enemyBullets.length, 0);
  assert.equal(game.boss.chargingTurret.side, 'left');
  for (let step = 0; step < 7; step++) game.update(0.05);
  assert.equal(game.enemyBullets.length, 2);
  assert.ok(game.enemyBullets.every((bullet) => bullet.bouncesLeft === 1));
  game.enemyBullets = [];

  // Destroy left turret independently (+500 bonus)
  const leftTurret = game.boss.parts[0];
  game.damageBossPart(leftTurret, 15);
  assert.equal(leftTurret.hp, 0);
  assert.ok(game.score >= 500);
  assert.equal(getBossPhase(game.boss), 2);
  game.damageBoss(5);
  assert.equal(game.boss.hp, coreHp);

  // Destroy right turret -> strips side weapons and triggers Hydra Vortex enrage
  const rightTurret = game.boss.parts[1];
  game.damageBossPart(rightTurret, 15);
  game.update(0.02);
  assert.equal(game.boss.announcedEnrage, true);
  assert.equal(getBossPhase(game.boss), 3);
  game.enemyBullets = [];

  // Bouncing bullet reflects off left arena wall
  game.enemyBullets.push({ x: 15, y: 200, vx: -100, vy: 150, color: '#53f3ff', bouncesLeft: 1 });
  game.update(0.05);
  assert.equal(game.enemyBullets[0].bouncesLeft, 0);
  assert.ok(game.enemyBullets[0].vx > 0);
});

test('Wave 9 spawns NEURAL OVERLORD with teleport, slowing glitch zones, and endless MK-2 loop', () => {
  const game = newGame();
  game.wave = 9;
  game.spawnWave();
  assert.equal(game.boss.id, 'neural-overlord');
  game.boss.introTimer = 0;

  // Spawn glitch zone over player and verify movement speed is slowed
  game.boss.glitchZones.push({ x: game.ship.x - 40, y: 420, width: 80, height: 36, timer: 5, warning: 0 });
  const startX = game.ship.x;
  game.onKeyDown('ArrowRight');
  game.update(0.05);
  const slowedDelta = game.ship.x - startX;
  assert.equal(game.ship.slowed, true);
  assert.ok(slowedDelta < 12); // Normal speed 360 * 0.05 = 18; slowed = 8.6

  // Teleport triggers and fires mind burst
  game.boss.teleportTimer = 0.01;
  game.update(0.02);
  assert.ok(game.enemyBullets.length >= 4);

  game.boss.hp = Math.floor(game.boss.maxHp * 0.6);
  game.boss.laserCooldown = 0;
  game.update(0.02);
  assert.equal(getBossPhase(game.boss), 2);
  assert.equal(game.boss.laserState, 'telegraph');
  game.boss.laserState = 'idle';
  game.boss.laserCooldown = 10;

  // Corruption summons Glitch Kamikaze divers before entering Endless.
  game.boss.hp = Math.floor(game.boss.maxHp * 0.3);
  game.boss.summonTimer = 0.01;
  game.update(0.02);
  assert.equal(game.enemies.length, 1);
  assert.equal(game.enemies[0].diving, true);

  game.boss.hp = 1;
  game.damageBoss();
  for (let step = 0; step < 26; step++) game.update(0.05);
  assert.equal(game.state, 'boss-decision');
  game.onKeyDown('ArrowRight');
  game.onKeyDown('Space');
  assert.equal(game.wave, 10);

  // Wave 12 cycles cleanly to MK-2 Firewall Core for endless record runs
  game.wave = 12;
  game.spawnWave();
  assert.equal(game.boss.id, 'firewall-core');
  assert.equal(game.boss.name, 'FIREWALL CORE MK-2');
});

function defeatStoryBoss(game, wave) {
  game.wave = wave;
  game.spawnWave();
  while (game.boss.introTimer > 0) game.update(0.05);
  for (const part of game.boss.parts ?? []) game.damageBossPart(part, part.hp);
  game.damageBoss(game.boss.hp);
  for (let step = 0; step < 26; step++) game.update(0.05);
  assert.equal(game.state, 'boss-decision');
}

test('Firewall offers repair or EMP, and a held Space cannot select the reward', () => {
  const repaired = newGame();
  repaired.lives = 2;
  repaired.onKeyDown('Space');
  defeatStoryBoss(repaired, 3);
  repaired.onKeyDown('Space');
  assert.equal(repaired.state, 'boss-decision');
  repaired.onKeyUp('Space');
  repaired.onKeyDown('Space');
  assert.equal(repaired.wave, 4);
  assert.equal(repaired.lives, 3);

  const charged = newGame();
  charged.empCharge = 90;
  defeatStoryBoss(charged, 3);
  charged.onKeyDown('ArrowRight');
  charged.onKeyDown('Space');
  assert.equal(charged.wave, 4);
  assert.equal(charged.empCharge, 100);
  assert.ok(charged.empReserve > 0);
  charged.enemies = [];
  charged.triggerEmpNova();
  assert.ok(charged.empCharge > 0);
  assert.equal(charged.empReserve, 0);
});

test('Hydra offers a shield or a full Overdrive window at the start of Wave 7', () => {
  for (const [choice, property, value] of [
    ['ArrowLeft', 'shield', true],
    ['ArrowRight', 'overdriveTimer', 8],
  ]) {
    const game = newGame();
    defeatStoryBoss(game, 6);
    game.onKeyDown(choice);
    game.onKeyDown('Space');
    assert.equal(game.wave, 7);
    assert.equal(game.ship[property], value);
  }
});

test('extracting after Overlord submits the final score once', () => {
  const game = newGame();
  let submissions = 0;
  game.onGameOver = () => { submissions++; };
  defeatStoryBoss(game, 9);
  game.onKeyDown('Space');
  assert.equal(game.state, 'extracted');
  assert.equal(game.wave, 9);
  game.onKeyDown('Space');
  assert.equal(game.state, 'extracted');
  assert.equal(submissions, 1);
  game.onKeyUp('Space');
  game.onKeyDown('Space');
  assert.equal(game.wave, 1);
});

test('shield absorbs a hit and losing all 3 lives ends the game', () => {
  const game = newGame();
  game.applyPowerup('shield');
  assert.equal(game.ship.shield, true);

  game.damageShip();
  assert.equal(game.ship.shield, false);
  assert.equal(game.lives, 3);

  game.ship.invulnTimer = 0;
  game.damageShip();
  assert.equal(game.lives, 2);

  game.ship.invulnTimer = 0;
  game.damageShip();
  game.ship.invulnTimer = 0;
  game.damageShip();
  assert.equal(game.lives, 0);
  assert.equal(game.state, 'lost');

  // Space restarts after brief Game Over pause
  game.update(0.5);
  game.onKeyDown('Space');
  assert.equal(game.state, 'playing');
  assert.equal(game.lives, 3);
  assert.equal(game.score, 0);
});

test('ArrowUp fires EMP Nova at full charge, clearing enemy bullets and wiping column targets', () => {
  const game = newGame();
  game.empCharge = 100;
  game.enemyBullets.push({ x: 200, y: 300, vx: 0, vy: 200, color: '#ff5e7d' });

  const enemiesInLane = game.enemies.filter(
    (e) => Math.abs(e.x + e.width / 2 - game.ship.x) <= 46 + e.width / 2
  ).length;
  assert.ok(enemiesInLane > 0);

  const beforeCount = game.enemies.length;
  game.onKeyDown('ArrowUp');

  assert.equal(game.empCharge, 0);
  assert.equal(game.enemyBullets.length, 0);
  assert.ok(game.empBeamTimer > 0);
  assert.equal(game.enemies.length, beforeCount - enemiesInLane);
  assert.ok(game.score > 0);
});

test('one-way cyber barriers block enemy shots while bonus UFO awards points and powerup', () => {
  const game = newGame();
  const barrier = game.barriers[1];
  const initialHp = barrier.hp;

  game.enemyBullets.push({
    x: barrier.x + barrier.width / 2,
    y: barrier.y + 2,
    vx: 0,
    vy: 200,
    color: '#ff5e7d',
  });
  game.update(0.01);
  assert.equal(barrier.hp, initialHp - 1);
  assert.equal(game.enemyBullets.length, 0);

  game.ufo = { x: 240, y: 67, width: 34, height: 15, vx: 145, humTimer: 0.2 };
  game.playerBullets.push({ x: 256, y: 74, vx: 0, vy: -480, damage: 1, hitTargets: new Set() });
  game.update(0.01);
  assert.equal(game.ufo, null);
  assert.ok(game.score >= 500);
  assert.equal(game.powerups.length, 1);
});

test('weapon upgrades scale from Lv1 to Lv5 bolts, pierce passes through kills, and wingmen auto-fire', () => {
  const game = newGame();
  assert.equal(game.ship.weaponLevel, 1);

  const expectedCounts = [1, 2, 3, 4, 5];
  for (let lv = 1; lv <= 5; lv++) {
    game.playerBullets.length = 0;
    game.fireCooldown = 0;
    game.firePlayerWeapon();
    assert.equal(game.playerBullets.length, expectedCounts[lv - 1]);
    if (lv < 5) game.applyPowerup('weapon');
  }

  // Piercing allows bullet to survive after destroying an enemy
  game.applyPowerup('pierce');
  const firstEnemy = game.enemies[0];
  firstEnemy.hp = 1;
  game.playerBullets.length = 0;
  game.fireCooldown = 0;
  game.ship.weaponLevel = 1;
  game.firePlayerWeapon();
  const bolt = game.playerBullets[0];
  bolt.x = firstEnemy.x + firstEnemy.width / 2;
  bolt.y = firstEnemy.y + firstEnemy.height / 2;
  game.update(0.001);
  assert.equal(bolt.pierceLeft, 1);
  assert.ok(game.playerBullets.includes(bolt));

  // Wingmen spawn and auto-fire twin mini-bolts
  game.playerBullets.length = 0;
  game.applyPowerup('wingman');
  game.update(0.02);
  assert.equal(game.playerBullets.filter((b) => b.wingman).length, 2);
});

test('Wave 1 renders Story Intro feed and Boss wave renders Mega-Boss Warning overlay', () => {
  const labels = [];
  const ctx = {
    ...createStubContext(),
    ellipse() {},
    fillText(text) {
      labels.push(text);
    },
  };
  const game = new NeuralInvaders({ width: 512, height: 512, getContext: () => ctx });
  game.start();
  assert.ok(game.storyIntroTimer > 0);

  // Advance near end of Wave 1 Story Intro so all 3 lines are typed out
  for (let i = 0; i < 45; i++) game.update(0.05);
  game.render();
  assert.ok(labels.includes('[CENTRAL SERVER - SECTOR 04]'));
  assert.ok(labels.includes('[WARNING: SYSTEM BREACHED BY VIRUS WAVE]'));
  assert.ok(labels.includes('[NEURAL CORE FIGHTER - ENGAGED!]'));

  // Boss wave triggers red warning alert + identifying banner
  labels.length = 0;
  game.storyIntroTimer = 0;
  game.wave = 3;
  game.spawnWave();
  game.render();
  assert.ok(labels.includes('▲ WARNING: MEGA-BOSS INBOUND ▲'));
  assert.ok(labels.includes('[IDENTIFYING: FIREWALL CORE // THREAT LEVEL: MAXIMUM]'));
});

test('boss arrivals block direct fire, drone bolts and EMP without banking damage', () => {
  for (const wave of [3, 6, 9]) {
    const game = newGame();
    game.wave = wave;
    game.spawnWave();
    // Let the boss travel into the arena while the HP bar is still charging.
    for (let step = 0; step < 44; step++) game.update(0.05);
    const { boss } = game;
    assert.ok(boss.introTimer > 0);
    assert.equal(game.enemyBullets.length, 0);
    const targets = [boss, ...(boss.parts ?? [])];
    for (const target of targets) {
      game.playerBullets.push({
        x: boss.x + (target.offsetX ?? 0) + target.width / 2,
        y: boss.y + (target.offsetY ?? 0) + target.height / 2,
        vx: 0, vy: 0, damage: 500, wingman: target !== boss,
      });
    }
    game.updateBullets(0);
    assert.equal(game.playerBullets.length, 0);
    assert.equal(game.empCharge, 0);
    game.empCharge = 100;
    game.onKeyDown('ArrowUp');
    assert.equal(game.empCharge, 0);
    assert.equal(game.score, 0);
    assert.ok(targets.every((target) => target.hp === target.maxHp));
    while (boss.introTimer > 0) game.update(0.05);
    assert.equal(game.bannerText, 'FIGHT!');
    assert.ok(targets.every((target) => target.hp === target.maxHp));
    if (boss.parts) game.damageBossPart(boss.parts[0]);
    else game.damageBoss();
    const target = boss.parts?.[0] ?? boss;
    assert.equal(target.hp, target.maxHp - 1);
  }
});

test('five weapons, five pickups and the EMP threshold dispatch distinct effects', () => {
  const game = newGame();
  const sounds = [];
  game.audio.play = (id) => sounds.push(id);
  for (let level = 1; level <= 5; level++) {
    game.ship.weaponLevel = level;
    game.firePlayerWeapon();
  }
  assert.equal(new Set(sounds).size, 5);
  sounds.length = 0;
  game.ship.weaponLevel = 1;
  for (const type of ['weapon', 'pierce', 'overdrive', 'wingman', 'shield']) game.applyPowerup(type);
  assert.equal(new Set(sounds).size, 5);

  sounds.length = 0;
  game.addEmpCharge(99);
  game.addEmpCharge(1);
  game.addEmpCharge(25);
  game.enemies = [];
  game.triggerEmpNova();
  game.addEmpCharge(100);
  assert.deepEqual(sounds, ['EMP_READY', 'EMP_NOVA', 'EMP_READY']);
});

test('boss armor mitigates volley damage while EMP still rewards a lined-up hit', () => {
  const game = newGame();
  game.wave = 9;
  game.spawnWave();
  while (game.boss.introTimer > 0) game.update(0.05);
  const { boss } = game;
  const volley = new Set();
  game.damageBoss(1, true, volley);
  assert.ok(boss.hp > boss.maxHp - 1);
  game.damageBoss(1, true, volley);
  assert.equal(game.empCharge, 4);

  boss.phaseArmorTimer = 0;
  const exposedHp = boss.hp;
  game.damageBoss(1, true, new Set());
  assert.equal(boss.hp, exposedHp - 1);

  boss.phaseArmorTimer = 1;
  const armoredHp = boss.hp;
  game.empCharge = 100;
  game.ship.x = boss.x + boss.width / 2;
  game.onKeyDown('ArrowUp');
  assert.equal(boss.hp, armoredHp - 8);
});
