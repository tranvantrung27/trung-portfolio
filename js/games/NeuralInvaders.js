import { arcadeText } from '../config/arcade-language.js';
import { ARCADE_THEME } from '../config/arcade-theme.js';
import { BaseGame } from './BaseGame.js';
import { NeuralInvadersAudio } from './neural-invaders/audio.js';
import { BOSS_DECISIONS, renderBossDecision } from './neural-invaders/boss-decisions.js';
import {
  createBossForWave,
  getBossArmorScale,
  getBossCoreBounds,
  getBossDefinition,
  getBossPhase,
  getBossSubParts,
  renderBossEntity,
  updateBossBehavior,
} from './neural-invaders/bosses.js';

const ARENA = { left: 14, top: 60, right: 498, bottom: 460 };
const SHIP_Y = 434;
const SHIP_WIDTH = 34;
const SHIP_HEIGHT = 20;
const BARRIER_Y = 392;
const STARTING_LIVES = 3;
const MAX_COMBO = 4;
const COMBO_WINDOW = 2.4;
const MAX_EMP_CHARGE = 100;
const EMP_READY_COLOR = '#ffd166';
const EMP_READY_DIM = '#b78558';
const MAX_WEAPON_LEVEL = 5;

const WEAPON_TIERS = [
  null,
  { name: 'PULSE MK1', cooldown: 0.22, sound: 'SHOOT' },
  { name: 'TWIN MK2', cooldown: 0.2, sound: 'TWIN_SHOOT' },
  { name: 'TRI-SPREAD', cooldown: 0.19, sound: 'SPREAD_SHOOT' },
  { name: 'QUAD CORE', cooldown: 0.17, sound: 'QUAD_SHOOT' },
  { name: 'HYPER NOVA', cooldown: 0.15, sound: 'HYPER_SHOOT' },
];

const HEART_PIXELS = [
  '.##.##.',
  '#######',
  '#######',
  '.#####.',
  '..###..',
  '...#...',
];

const ENEMY_TYPES = {
  bug: {
    hp: 1,
    points: 100,
    color: '#63e9d8',
    width: 24,
    height: 18,
    sprite: [
      '..#..#..',
      '.######.',
      '##.##.##',
      '########',
      '.#.##.#.',
      '#......#',
    ],
  },
  glitch: {
    hp: 2,
    points: 200,
    color: '#a78bfa',
    width: 26,
    height: 18,
    sprite: [
      '.#....#.',
      '..####..',
      '.######.',
      '##.##.##',
      '########',
      '.#....#.',
    ],
  },
  sentinel: {
    hp: 3,
    points: 350,
    color: '#ffd166',
    width: 28,
    height: 20,
    sprite: [
      '..####..',
      '.######.',
      '##.##.##',
      '########',
      '.##..##.',
      '#..##..#',
    ],
  },
  warden: {
    hp: 5,
    points: 550,
    color: '#ff85a1',
    width: 30,
    height: 20,
    sprite: [
      '.##..##.',
      '########',
      '##.##.##',
      '########',
      '.######.',
      '#.#..#.#',
    ],
  },
};

const UFO_SPRITE = [
  '...######...',
  '.##########.',
  '############',
  '##.##..##.##',
  '.##########.',
];

const POWERUP_META = {
  weapon: { label: 'W', color: '#53f3ff', duration: 0, sound: 'WEAPON_UP' },
  pierce: { label: 'P', color: '#c084fc', duration: 10, sound: 'PIERCE_PICKUP' },
  overdrive: { label: 'R', color: '#ffd166', duration: 8, sound: 'OVERDRIVE_PICKUP' },
  wingman: { label: 'H', color: '#74b5ff', duration: 12, sound: 'WINGMAN_PICKUP' },
  shield: { label: '+', color: '#6bf0b5', duration: 0, sound: 'SHIELD_PICKUP' },
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * NeuralInvaders — Cyber Space Shooter for the 3D Arcade CRT.
 * Features permanent 5-tier weapon upgrades, tactical power-ups, escalating waves,
 * and multi-phase Mega-Boss encounters with telegraphed laser beams & escort drones.
 */
export class NeuralInvaders extends BaseGame {
  audio = new NeuralInvadersAudio();

  constructor(canvas) {
    super(canvas);
    this.stars = Array.from({ length: 30 }, (_, index) => ({
      x: 20 + ((index * 73) % (this.width - 40)),
      y: ARENA.top + 6 + ((index * 59) % (ARENA.bottom - ARENA.top - 12)),
      speed: 20 + (index % 4) * 16,
      size: index % 5 === 0 ? 2 : 1.3,
    }));
  }

  start() {
    super.start();
    this.audio.stop();
    this.audio.unlock();
    this.score = 0;
    this.lives = STARTING_LIVES;
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.empCharge = 0;
    this.empReadyElapsed = 0;
    this.empReserve = 0;
    this.empBeamTimer = 0;
    this.empBeamX = this.width / 2;
    this.shakeTimer = 0;
    this.shakeStrength = 0;
    this.storyIntroTimer = 2.6;
    this.storyMaxIntro = 2.6;
    this.state = 'playing';
    this.gameOverElapsed = 0;
    this.decisionIndex = 0;
    this.bannerTimer = 0;
    this.bannerText = arcadeText('WAVE 1', 'ĐỢT 1');

    this.ship = {
      x: this.width / 2,
      y: SHIP_Y,
      width: SHIP_WIDTH,
      height: SHIP_HEIGHT,
      weaponLevel: 1,
      shield: false,
      invulnTimer: 0,
      pierceTimer: 0,
      overdriveTimer: 0,
      wingmanTimer: 0,
      wingmanCooldown: 0,
      muzzleFlash: 0,
    };

    this.barriers = [120, 256, 392].map((cx) => ({
      x: cx - 28,
      y: BARRIER_Y,
      width: 56,
      height: 8,
      hp: 4,
      maxHp: 4,
    }));

    this.playerBullets = [];
    this.enemyBullets = [];
    this.powerups = [];
    this.particles = [];
    this.popups = [];
    this.ufo = null;
    this.ufoSpawnTimer = 10;
    this.diveTimer = 5.5;
    this.fireCooldown = 0;
    this.waveClearTimer = 0;

    this.releaseControls();
    this.spawnWave();
    this.audio.play('INTRO_BOOT');
  }

  stop() {
    super.stop();
    this.releaseControls();
    this.audio.stop();
  }

  releaseControls({ keepConfirmKey = false } = {}) {
    this.left = false;
    this.right = false;
    this.firing = false;
    if (!keepConfirmKey) {
      this.spaceHeld = false;
      this.waitForConfirmRelease = false;
    }
  }

  onKeyDown(code) {
    this.audio.unlock();
    const repeatSpace = code === 'Space' && this.spaceHeld;
    if (code === 'Space') this.spaceHeld = true;
    if (this.state === 'boss-decision') {
      if (code === 'ArrowLeft') this.decisionIndex = 0;
      if (code === 'ArrowRight') this.decisionIndex = 1;
      if (code === 'Space' && !repeatSpace) {
        this.waitForConfirmRelease = true;
        this.resolveBossDecision();
      }
      return;
    }

    if (code === 'ArrowLeft') this.left = true;
    if (code === 'ArrowRight') this.right = true;
    if (code === 'ArrowUp' && this.state === 'playing' && this.empCharge >= MAX_EMP_CHARGE) {
      this.triggerEmpNova();
      return;
    }
    if (code !== 'Space') return;
    if (this.waitForConfirmRelease) return;

    if (this.state === 'lost' || this.state === 'extracted') {
      if (this.state === 'extracted' || this.gameOverElapsed >= 0.45) {
        this.start();
        this.onGameRestart?.();
      }
      return;
    }
    this.firing = true;
    if (this.fireCooldown <= 0 && this.state === 'playing') {
      this.firePlayerWeapon();
    }
  }

  onKeyUp(code) {
    if (code === 'ArrowLeft') this.left = false;
    if (code === 'ArrowRight') this.right = false;
    if (code === 'Space') {
      this.firing = false;
      this.spaceHeld = false;
      this.waitForConfirmRelease = false;
    }
  }

  isBossWave() {
    return this.wave % 3 === 0;
  }

  spawnWave() {
    this.audio.stopBossMusic();
    this.enemies = [];
    this.boss = null;
    this.enemyBullets = [];
    this.enemyDir = 1;

    // Gentle easy Wave 1 -> escalates sharply in later waves
    this.enemyShootTimer = Math.max(0.32, 1.55 - (this.wave - 1) * 0.16);
    this.diveTimer = Math.max(2.0, 5.8 - (this.wave - 1) * 0.5);
    this.bannerText = this.isBossWave() ? `${arcadeText('MEGA BOSS · WAVE', 'TRÙM · ĐỢT')} ${this.wave}` : `${arcadeText('WAVE', 'ĐỢT')} ${this.wave}`;
    this.bannerTimer = 1.65;

    for (const barrier of this.barriers) {
      if (barrier.hp > 0 && barrier.hp < barrier.maxHp) barrier.hp++;
    }

    if (this.isBossWave()) {
      this.boss = createBossForWave(this.wave, ARENA);
      this.bannerText = '';
      this.bannerTimer = 0;
      this.audio.play(getBossDefinition(this.boss).warning);
      return;
    }

    const rows = this.wave === 1 ? 3 : Math.min(4 + Math.floor((this.wave - 2) / 2), 5);
    const cols = this.wave === 1 ? 6 : 7;
    const colGap = this.wave === 1 ? 62 : 54;
    const rowGap = 32;
    const startX = (this.width - (cols - 1) * colGap) / 2;
    const startY = 92;

    for (let row = 0; row < rows; row++) {
      let typeKey = 'bug';
      if (this.wave === 1) {
        typeKey = row === 0 ? 'glitch' : 'bug';
      } else if (this.wave >= 4) {
        typeKey = row === 0 ? 'warden' : row === 1 ? 'sentinel' : row === 2 ? 'glitch' : 'bug';
      } else {
        typeKey = row === 0 ? 'sentinel' : row === 1 ? 'glitch' : 'bug';
      }

      const spec = ENEMY_TYPES[typeKey];
      const hpBoost = this.wave >= 7 ? Math.floor((this.wave - 5) / 3) : 0;
      for (let col = 0; col < cols; col++) {
        this.enemies.push({
          type: typeKey,
          x: startX + col * colGap - spec.width / 2,
          y: startY + row * rowGap,
          width: spec.width,
          height: spec.height,
          hp: spec.hp + hpBoost,
          maxHp: spec.hp + hpBoost,
          points: spec.points,
          color: spec.color,
          flashTimer: 0,
          diving: false,
          diveVx: 0,
          diveVy: 0,
        });
      }
    }
    this.initialEnemyCount = this.enemies.length;
  }

  firePlayerWeapon() {
    const tier = WEAPON_TIERS[this.ship.weaponLevel];
    const rapid = this.ship.overdriveTimer > 0;
    const pierce = this.ship.pierceTimer > 0;
    this.fireCooldown = rapid ? tier.cooldown * 0.56 : tier.cooldown;
    this.ship.muzzleFlash = 0.06;

    const x = this.ship.x;
    const y = this.ship.y - 14;
    const speed = rapid ? -540 : -490;
    const volley = new Set();
    const addBolt = (bx, by, vx, vy, damage = 1, heavy = false) => {
      this.playerBullets.push({
        x: bx,
        y: by,
        vx,
        vy,
        damage,
        heavy,
        pierceLeft: pierce ? 2 : 0,
        hitTargets: new Set(),
        volley,
      });
    };

    switch (this.ship.weaponLevel) {
      case 1:
        addBolt(x, y, 0, speed, 1, false);
        break;
      case 2:
        addBolt(x - 8, y + 2, 0, speed, 1, false);
        addBolt(x + 8, y + 2, 0, speed, 1, false);
        break;
      case 3:
        addBolt(x, y, 0, speed, 1, true);
        addBolt(x - 10, y + 4, -78, speed + 20, 1, false);
        addBolt(x + 10, y + 4, 78, speed + 20, 1, false);
        break;
      case 4:
        addBolt(x - 7, y, 0, speed - 20, 2, true);
        addBolt(x + 7, y, 0, speed - 20, 2, true);
        addBolt(x - 14, y + 6, -95, speed + 25, 1, false);
        addBolt(x + 14, y + 6, 95, speed + 25, 1, false);
        break;
      default: // Lv 5 HYPER NOVA
        addBolt(x, y - 3, 0, speed - 40, 2, true);
        addBolt(x - 10, y + 2, -38, speed - 15, 2, true);
        addBolt(x + 10, y + 2, 38, speed - 15, 2, true);
        addBolt(x - 16, y + 7, -115, speed + 20, 1, false);
        addBolt(x + 16, y + 7, 115, speed + 20, 1, false);
        break;
    }

    this.audio.play(rapid ? 'RAPID_SHOOT' : tier.sound);
  }

  fireWingmen() {
    const target = this.boss ?? this.ufo ?? this.enemies[0];
    const volley = new Set();
    for (const side of [-24, 24]) {
      const wx = this.ship.x + side;
      const wy = this.ship.y + 2;
      let vx = 0;
      let vy = -440;
      if (target) {
        const tx = target.x + target.width / 2;
        const ty = target.y + target.height / 2;
        const dist = Math.max(1, Math.hypot(tx - wx, ty - wy));
        vx = ((tx - wx) / dist) * 450;
        vy = ((ty - wy) / dist) * 450;
      }
      this.playerBullets.push({
        x: wx,
        y: wy,
        vx,
        vy,
        damage: 1,
        heavy: false,
        wingman: true,
        pierceLeft: 0,
        hitTargets: new Set(),
        volley,
      });
    }
  }

  triggerEmpNova() {
    this.empCharge = this.empReserve;
    this.empReadyElapsed = 0;
    this.empReserve = 0;
    this.empBeamTimer = 0.28;
    this.empBeamX = this.ship.x;
    this.enemyBullets = [];
    this.addShake(5, 0.24);
    this.audio.play('EMP_NOVA');

    const beamHalfWidth = 48;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const ecx = enemy.x + enemy.width / 2;
      if (Math.abs(ecx - this.empBeamX) <= beamHalfWidth + enemy.width / 2) {
        enemy.hp = 1;
        this.damageEnemy(i, 1, false);
      }
    }

    if (this.boss && this.boss.introTimer <= 0) {
      for (const sub of getBossSubParts(this.boss)) {
        const scx = sub.x + sub.width / 2;
        if (Math.abs(scx - this.empBeamX) <= beamHalfWidth + sub.width / 2) {
          this.damageBossPart(sub.part, 6);
        }
      }
      const core = getBossCoreBounds(this.boss);
      const bcx = core.x + core.width / 2;
      if (Math.abs(bcx - this.empBeamX) <= beamHalfWidth + core.width / 2) {
        this.damageBoss(8, false);
      }
    }

    if (this.ufo && Math.abs(this.ufo.x + this.ufo.width / 2 - this.empBeamX) <= beamHalfWidth + 20) {
      this.destroyUfo();
    }

    this.popups.push({
      x: this.ship.x,
      y: this.ship.y - 30,
      text: 'EMP NOVA!',
      color: '#53f3ff',
      life: 0.9,
    });
  }

  addShake(strength, duration) {
    this.shakeStrength = Math.max(this.shakeStrength, strength);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  update(dt) {
    if (!this.isActive) return;
    if (this.state === 'boss-decision' || this.state === 'extracted') return;
    if (this.state === 'lost') {
      this.gameOverElapsed += dt;
      return;
    }

    this.audio.beginFrame();
    const elapsed = Math.min(dt, 0.05);

    this.updateBackdrop(elapsed);
    this.updateTimers(elapsed);
    this.updateShip(elapsed);
    this.updateUfo(elapsed);
    this.updateBullets(elapsed);
    this.updatePowerups(elapsed);
    this.updateParticles(elapsed);

    if (this.state === 'wave-clear') {
      this.waveClearTimer -= elapsed;
      if (this.waveClearTimer <= 0) {
        if (BOSS_DECISIONS[this.wave]) {
          this.decisionIndex = 0;
          this.releaseControls({ keepConfirmKey: true });
          this.state = 'boss-decision';
          this.audio.play(BOSS_DECISIONS[this.wave].sound);
        } else {
          this.advanceWave();
        }
      }
      return;
    }

    if (this.boss) {
      this.updateBoss(elapsed);
    } else {
      this.updateSwarm(elapsed);
    }
  }

  updateBackdrop(dt) {
    const heightSpan = ARENA.bottom - ARENA.top - 8;
    for (const star of this.stars) {
      star.y += star.speed * dt;
      if (star.y > ARENA.bottom - 4) {
        star.y = ARENA.top + 4 + ((star.y - ARENA.bottom) % heightSpan);
      }
    }
  }

  updateTimers(dt) {
    this.empReadyElapsed = this.empCharge >= MAX_EMP_CHARGE ? this.empReadyElapsed + dt : 0;
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.storyIntroTimer > 0) this.storyIntroTimer = Math.max(0, this.storyIntroTimer - dt);
    if (this.empBeamTimer > 0) this.empBeamTimer = Math.max(0, this.empBeamTimer - dt);
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeStrength = 0;
    }
    if (this.ship.muzzleFlash > 0) this.ship.muzzleFlash = Math.max(0, this.ship.muzzleFlash - dt);
    if (this.ship.invulnTimer > 0) this.ship.invulnTimer = Math.max(0, this.ship.invulnTimer - dt);
    if (this.ship.pierceTimer > 0) this.ship.pierceTimer = Math.max(0, this.ship.pierceTimer - dt);
    if (this.ship.overdriveTimer > 0) {
      this.ship.overdriveTimer = Math.max(0, this.ship.overdriveTimer - dt);
    }
    if (this.ship.wingmanTimer > 0) {
      this.ship.wingmanTimer = Math.max(0, this.ship.wingmanTimer - dt);
      if (this.ship.wingmanCooldown > 0) {
        this.ship.wingmanCooldown = Math.max(0, this.ship.wingmanCooldown - dt);
      }
      if (this.ship.wingmanCooldown <= 0 && this.state === 'playing' && (this.enemies.length || this.boss || this.ufo)) {
        this.ship.wingmanCooldown = 0.42;
        this.fireWingmen();
      }
    }
    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }
  }

  updateShip(dt) {
    const direction = Number(this.right) - Number(this.left);
    const minX = ARENA.left + this.ship.width / 2 + 8;
    const maxX = ARENA.right - this.ship.width / 2 - 8;
    const inGlitch = Boolean(
      this.boss?.glitchZones?.some(
        (z) => z.warning <= 0 && this.ship.x >= z.x && this.ship.x <= z.x + z.width
      )
    );
    this.ship.slowed = inGlitch;
    const speed = inGlitch ? 172 : 360;
    this.ship.x = clamp(this.ship.x + direction * speed * dt, minX, maxX);

    if (this.firing && this.fireCooldown <= 0 && this.state === 'playing') {
      this.firePlayerWeapon();
    }
  }

  updateUfo(dt) {
    if (this.ufo) {
      this.ufo.x += this.ufo.vx * dt;
      this.ufo.humTimer -= dt;
      if (this.ufo.humTimer <= 0) {
        this.ufo.humTimer = 0.32;
        this.audio.play('UFO_HUM');
      }
      if (this.ufo.x < ARENA.left - 50 || this.ufo.x > ARENA.right + 50) {
        this.ufo = null;
      }
      return;
    }

    if (this.state !== 'playing') return;
    this.ufoSpawnTimer -= dt;
    if (this.ufoSpawnTimer <= 0) {
      this.ufoSpawnTimer = 11 + Math.random() * 6;
      const fromLeft = Math.random() < 0.5;
      this.ufo = {
        x: fromLeft ? ARENA.left - 34 : ARENA.right + 4,
        y: 67,
        width: 34,
        height: 15,
        vx: (fromLeft ? 1 : -1) * 145,
        humTimer: 0.05,
      };
    }
  }

  updateSwarm(dt) {
    if (!this.enemies.length) {
      this.completeWave();
      return;
    }

    const formation = this.enemies.filter((e) => !e.diving);
    const ratio = 1 - formation.length / Math.max(1, this.initialEnemyCount);
    const baseSpeed = this.wave === 1 ? 32 : 42 + this.wave * 9;
    const speed = baseSpeed * (1 + ratio * 1.45);
    let hitWall = false;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.flashTimer > 0) enemy.flashTimer = Math.max(0, enemy.flashTimer - dt);

      if (enemy.diving) {
        enemy.x += enemy.diveVx * dt;
        enemy.y += enemy.diveVy * dt;
        enemy.diveVx = clamp(
          enemy.diveVx + (this.ship.x - (enemy.x + enemy.width / 2)) * 0.9 * dt,
          -145,
          145
        );

        for (const barrier of this.barriers) {
          if (barrier.hp > 0 && this.rectsOverlap(enemy, barrier)) {
            barrier.hp = Math.max(0, barrier.hp - 2);
            this.enemies.splice(i, 1);
            this.spawnExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, enemy.color, 10);
            break;
          }
        }
        if (!this.enemies[i]) continue;

        const shipRect = {
          x: this.ship.x - this.ship.width / 2 + 4,
          y: this.ship.y - 10,
          width: this.ship.width - 8,
          height: this.ship.height,
        };
        if (this.ship.invulnTimer <= 0 && this.rectsOverlap(enemy, shipRect)) {
          this.enemies.splice(i, 1);
          this.damageShip();
          continue;
        }
        if (enemy.y > ARENA.bottom - 4) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      enemy.x += this.enemyDir * speed * dt;
      if (
        (this.enemyDir > 0 && enemy.x + enemy.width >= ARENA.right - 10) ||
        (this.enemyDir < 0 && enemy.x <= ARENA.left + 10)
      ) {
        hitWall = true;
      }
    }

    if (!this.enemies.length) {
      this.completeWave();
      return;
    }

    if (hitWall) {
      this.enemyDir *= -1;
      for (const enemy of this.enemies) {
        if (enemy.diving) continue;
        enemy.y += 14;
        if (enemy.y + enemy.height >= BARRIER_Y - 4) {
          this.triggerGameOver();
          return;
        }
      }
    }

    // Divers start from Wave 2+, scaling up in higher waves
    if (this.wave >= 2 && formation.length > 1) {
      this.diveTimer -= dt;
      if (this.diveTimer <= 0) {
        this.diveTimer = Math.max(1.9, 5.2 - this.wave * 0.4);
        const diverCount = this.wave >= 5 && formation.length > 4 ? 2 : 1;
        for (let d = 0; d < diverCount; d++) {
          const pool = formation.filter((e) => !e.diving);
          const diver = pool[Math.floor(Math.random() * pool.length)];
          if (diver) {
            diver.diving = true;
            diver.diveVx = clamp((this.ship.x - diver.x) * 0.45, -115, 115);
            diver.diveVy = 175 + Math.min(this.wave * 11, 90);
          }
        }
      }
    }

    this.enemyShootTimer -= dt;
    if (this.enemyShootTimer <= 0 && formation.length) {
      const shooters = formation.filter(
        (candidate) =>
          !formation.some(
            (other) =>
              other !== candidate &&
              Math.abs(other.x - candidate.x) < 16 &&
              other.y > candidate.y
          )
      );
      const shooter = shooters[Math.floor(Math.random() * shooters.length)] ?? formation[0];
      const sx = shooter.x + shooter.width / 2;
      const sy = shooter.y + shooter.height;
      const aimX =
        shooter.type === 'sentinel' || shooter.type === 'warden'
          ? clamp((this.ship.x - sx) * 0.42, -85, 85)
          : 0;
      const bulletSpeed = (this.wave === 1 ? 165 : 195) + Math.min(this.wave * 14, 125);

      if (shooter.type === 'warden') {
        this.enemyBullets.push(
          { x: sx, y: sy, vx: aimX - 45, vy: bulletSpeed, color: '#ff85a1' },
          { x: sx, y: sy, vx: aimX + 45, vy: bulletSpeed, color: '#ff85a1' }
        );
      } else {
        this.enemyBullets.push({
          x: sx,
          y: sy,
          vx: aimX,
          vy: bulletSpeed,
          color: shooter.type === 'sentinel' ? '#ffd166' : '#ff5e7d',
        });
      }
      this.enemyShootTimer = Math.max(0.3, (this.wave === 1 ? 1.55 : 1.2) - this.wave * 0.08 - ratio * 0.32);
    }
  }

  updateBoss(dt) {
    const boss = this.boss;
    if (!boss) return;
    if (boss.flashTimer > 0) boss.flashTimer = Math.max(0, boss.flashTimer - dt);
    updateBossBehavior(this, boss, dt, ARENA, SHIP_Y);
    if (boss.introTimer <= 0 && this.state === 'playing') {
      this.audio.updateBossMusic(boss.id, getBossPhase(boss));
    }
  }

  updateBullets(dt) {
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const bullet = this.playerBullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;

      if (bullet.y < ARENA.top + 4 || bullet.x < ARENA.left || bullet.x > ARENA.right) {
        this.playerBullets.splice(i, 1);
        continue;
      }

      if (this.ufo && this.hitsRect(bullet, this.ufo, 3)) {
        this.playerBullets.splice(i, 1);
        this.destroyUfo();
        continue;
      }

      if (this.boss) {
        const hitSub = getBossSubParts(this.boss).find(
          (sub) => !bullet.hitTargets?.has(sub.part) && this.hitsRect(bullet, sub, 3)
        );
        if (hitSub) {
          bullet.hitTargets?.add(hitSub.part);
          this.playerBullets.splice(i, 1);
          this.damageBossPart(hitSub.part, bullet.damage ?? 1, bullet.volley);
          continue;
        }
        if (!bullet.hitTargets?.has(this.boss) && this.hitsRect(bullet, getBossCoreBounds(this.boss), 3)) {
          bullet.hitTargets?.add(this.boss);
          this.playerBullets.splice(i, 1);
          this.damageBoss(bullet.damage ?? 1, true, bullet.volley);
          continue;
        }
      }

      const enemyIndex = this.enemies.findIndex(
        (enemy) => !bullet.hitTargets?.has(enemy) && this.hitsRect(bullet, enemy, 3)
      );
      if (enemyIndex !== -1) {
        const hitEnemy = this.enemies[enemyIndex];
        bullet.hitTargets?.add(hitEnemy);
        const destroyed = this.damageEnemy(enemyIndex, bullet.damage ?? 1);
        if (destroyed && bullet.pierceLeft > 0) {
          bullet.pierceLeft--;
        } else {
          this.playerBullets.splice(i, 1);
        }
      }
    }

    const shipRect = {
      x: this.ship.x - this.ship.width / 2 + 4,
      y: this.ship.y - 10,
      width: this.ship.width - 8,
      height: this.ship.height,
    };

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const bullet = this.enemyBullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;

      if (bullet.bouncesLeft > 0 && (bullet.x <= ARENA.left + 4 || bullet.x >= ARENA.right - 4)) {
        bullet.x = clamp(bullet.x, ARENA.left + 4, ARENA.right - 4);
        bullet.vx *= -1;
        bullet.bouncesLeft--;
      }

      if (bullet.y > ARENA.bottom - 4 || bullet.x < ARENA.left || bullet.x > ARENA.right) {
        this.enemyBullets.splice(i, 1);
        continue;
      }

      const hitBarrier = this.barriers.find((b) => b.hp > 0 && this.hitsRect(bullet, b, 3));
      if (hitBarrier) {
        hitBarrier.hp--;
        this.enemyBullets.splice(i, 1);
        this.spawnExplosion(bullet.x, bullet.y, '#63e9d8', 4);
        continue;
      }

      if (this.ship.invulnTimer <= 0 && this.hitsRect(bullet, shipRect, 4)) {
        this.enemyBullets.splice(i, 1);
        this.damageShip();
      }
    }
  }

  hitsRect(point, rect, radius = 0) {
    return (
      point.x + radius >= rect.x &&
      point.x - radius <= rect.x + rect.width &&
      point.y + radius >= rect.y &&
      point.y - radius <= rect.y + rect.height
    );
  }

  rectsOverlap(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  destroyUfo() {
    if (!this.ufo) return;
    const cx = this.ufo.x + this.ufo.width / 2;
    const cy = this.ufo.y + this.ufo.height / 2;
    const earned = 500 * this.combo;
    this.score += earned;
    this.addEmpCharge(30);
    this.ufo = null;
    this.addShake(3, 0.16);
    this.audio.play('UFO_HIT');
    this.spawnExplosion(cx, cy, '#ffd166', 16);
    this.popups.push({ x: cx, y: cy + 10, text: `UFO +${earned}`, color: '#ffd166', life: 1.0 });
    this.spawnPowerup(cx, cy, this.ship.weaponLevel < MAX_WEAPON_LEVEL ? 'weapon' : undefined);
  }

  damageEnemy(index, damage = 1, grantCharge = true) {
    const enemy = this.enemies[index];
    if (!enemy) return false;
    enemy.hp -= damage;
    if (enemy.hp > 0) {
      enemy.flashTimer = 0.08;
      this.audio.play('ENEMY_HIT');
      return false;
    }

    this.enemies.splice(index, 1);
    const diveBonus = enemy.diving ? 2 : 1;
    const earned = enemy.points * this.combo * diveBonus;
    this.score += earned;
    this.combo = Math.min(MAX_COMBO, this.combo + 1);
    this.comboTimer = COMBO_WINDOW;
    if (grantCharge) {
      this.addEmpCharge(enemy.diving ? 16 : 8);
    }
    this.audio.play('ENEMY_DESTROY', 1 + (this.combo - 1) * 0.08);

    const cx = enemy.x + enemy.width / 2;
    const cy = enemy.y + enemy.height / 2;
    this.spawnExplosion(cx, cy, enemy.color, 9);
    this.popups.push({
      x: cx,
      y: cy,
      text: enemy.diving ? `${arcadeText('SNIPE', 'HẠ CẢM TỬ')} +${earned}` : `+${earned}`,
      color: enemy.diving ? '#ffd166' : enemy.color,
      life: 0.75,
    });

    const dropChance =
      enemy.type === 'warden'
        ? 0.45
        : enemy.type === 'sentinel'
          ? 0.34
          : enemy.type === 'glitch'
            ? 0.22
            : 0.15;
    if (Math.random() < dropChance) {
      this.spawnPowerup(cx, cy);
    }

    if (!this.enemies.length && !this.boss && this.state === 'playing') {
      this.completeWave();
    }
    return true;
  }

  damageBossPart(part, damage = 1, volley) {
    if (!part || part.hp <= 0 || !this.boss || this.boss.introTimer > 0) return;
    part.hp = Math.max(0, part.hp - this.getBossImpact(part, damage, volley));
    const px = this.boss.x + part.offsetX + part.width / 2;
    const py = this.boss.y + part.offsetY + part.height / 2;

    if (part.hp > 0) {
      part.flashTimer = 0.08;
      this.audio.play('BOSS_HIT');
      this.spawnExplosion(px, py, '#53f3ff', 3);
      return;
    }

    const earned = 500 + this.boss.loop * 250;
    this.score += earned;
    this.addShake(4, 0.24);
    this.audio.play('TURRET_DESTROY');
    this.spawnExplosion(px, py, '#ffd166', 16);
    this.popups.push({ x: px, y: py, text: `${arcadeText('TURRET', 'Ụ PHÁO')} +${earned}`, color: '#53f3ff', life: 0.95 });
    this.spawnPowerup(px, py);
  }

  getBossImpact(target, damage, volley, grantCharge = true) {
    // A burst still rewards multiple hits, but each follow-up against the same armor plate deals less.
    const followUp = volley?.has(target);
    volley?.add(target);
    if (grantCharge && !followUp) this.addEmpCharge(4);
    if (!volley) return damage;
    const impact = damage === 2 ? 1.35 : damage;
    return followUp ? impact * 0.18 : impact;
  }

  damageBoss(damage = 1, grantCharge = true, volley) {
    const boss = this.boss;
    if (!boss || boss.introTimer > 0) return;
    if (boss.parts && getBossPhase(boss) < 3) {
      this.spawnExplosion(boss.x + boss.width / 2, boss.y + boss.height, '#86cfe0', 3);
      return;
    }

    const armor = volley ? getBossArmorScale(boss) : 1;
    boss.hp -= this.getBossImpact(boss, damage, volley, grantCharge) * armor;
    if (boss.hp > 0) {
      boss.flashTimer = 0.07;
      this.audio.play('BOSS_HIT');
      this.spawnExplosion(
        boss.x + Math.random() * boss.width,
        boss.y + boss.height - 6,
        '#ffd166',
        3
      );
      return;
    }

    const cx = boss.x + boss.width / 2;
    const cy = boss.y + boss.height / 2;
    const earned = 1500 + boss.tier * 1200;
    this.score += earned;
    this.boss = null;
    this.enemies = []; // Clear any remaining escort drones
    this.addShake(7, 0.42);
    this.audio.stopBossMusic();
    this.audio.play('BOSS_DESTROY');
    this.spawnExplosion(cx, cy, '#ffd166', 26);
    this.spawnExplosion(cx, cy, '#53f3ff', 18);
    this.popups.push({ x: cx, y: cy, text: `${arcadeText('BOSS', 'TRÙM')} +${earned}`, color: '#ffd166', life: 1.25 });
    this.spawnPowerup(cx - 24, cy, 'weapon');
    this.spawnPowerup(cx + 24, cy, 'shield');
    this.completeWave();
  }

  completeWave() {
    this.state = 'wave-clear';
    this.waveClearTimer = 1.25;
    this.enemyBullets = [];
    this.bannerText = arcadeText('SECTOR CLEARED', 'ĐÃ DỌN SẠCH KHU VỰC');
    this.bannerTimer = 1.25;
    this.audio.play('WAVE_CLEAR');
  }

  advanceWave() {
    this.wave++;
    this.state = 'playing';
    this.spawnWave();
  }

  resolveBossDecision() {
    const { id } = BOSS_DECISIONS[this.wave].choices[this.decisionIndex];
    if (id === 'extract') {
      this.state = 'extracted';
      this.audio.play('MISSION_COMPLETE');
      this.audio.playHighScoreIfNew(this.score);
      this.onGameOver?.();
      return;
    }

    this.advanceWave();
    if (id === 'repair') this.applyPowerup('shield');
    if (id === 'shield') {
      this.ship.shield = true;
      this.audio.play(POWERUP_META.shield.sound);
    }
    if (id === 'overdrive') this.applyPowerup('overdrive');
    if (id === 'endless') this.audio.play('ENDLESS_START');
    if (id === 'charge') {
      this.empReserve = Math.max(0, this.empCharge + 35 - MAX_EMP_CHARGE);
      this.addEmpCharge(35);
    }
  }

  addEmpCharge(amount) {
    const wasReady = this.empCharge >= MAX_EMP_CHARGE;
    this.empCharge = Math.min(MAX_EMP_CHARGE, this.empCharge + amount);
    if (!wasReady && this.empCharge === MAX_EMP_CHARGE) this.audio.play('EMP_READY');
  }

  spawnPowerup(x, y, forcedType) {
    let type = forcedType;
    if (!type) {
      const roll = Math.random();
      if (this.ship.weaponLevel < MAX_WEAPON_LEVEL && roll < 0.34) {
        type = 'weapon';
      } else {
        const pool = ['weapon', 'pierce', 'overdrive', 'wingman', 'shield'];
        type = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    this.powerups.push({ x, y, type, vy: 112, radius: 11 });
  }

  updatePowerups(dt) {
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const drop = this.powerups[i];
      drop.y += drop.vy * dt;
      if (drop.y > ARENA.bottom - 4) {
        this.powerups.splice(i, 1);
        continue;
      }

      if (
        Math.abs(drop.x - this.ship.x) <= this.ship.width / 2 + drop.radius &&
        Math.abs(drop.y - this.ship.y) <= this.ship.height / 2 + drop.radius
      ) {
        this.powerups.splice(i, 1);
        this.applyPowerup(drop.type);
      }
    }
  }

  applyPowerup(type) {
    this.audio.play(POWERUP_META[type]?.sound);
    if (type === 'weapon') {
      if (this.ship.weaponLevel < MAX_WEAPON_LEVEL) {
        this.ship.weaponLevel++;
        this.popups.push({
          x: this.ship.x,
          y: this.ship.y - 24,
          text: `${WEAPON_TIERS[this.ship.weaponLevel].name}!`,
          color: '#53f3ff',
          life: 1.05,
        });
      } else {
        this.score += 500;
        this.addEmpCharge(25);
        this.popups.push({
          x: this.ship.x,
          y: this.ship.y - 24,
          text: arcadeText('MAX GUN +500', 'SÚNG TỐI ĐA +500'),
          color: '#ffd166',
          life: 1.0,
        });
      }
      return;
    }

    if (type === 'pierce') {
      this.ship.pierceTimer = POWERUP_META.pierce.duration;
      this.popups.push({ x: this.ship.x, y: this.ship.y - 22, text: arcadeText('PIERCE LASER', 'ĐẠN XUYÊN'), color: '#c084fc', life: 0.95 });
    } else if (type === 'overdrive') {
      this.ship.overdriveTimer = POWERUP_META.overdrive.duration;
      this.popups.push({ x: this.ship.x, y: this.ship.y - 22, text: arcadeText('OVERDRIVE', 'BẮN NHANH'), color: '#ffd166', life: 0.95 });
    } else if (type === 'wingman') {
      this.ship.wingmanTimer = POWERUP_META.wingman.duration;
      this.popups.push({ x: this.ship.x, y: this.ship.y - 22, text: arcadeText('WING DRONES', 'DRONE HỘ TỐNG'), color: '#74b5ff', life: 0.95 });
    } else if (type === 'shield') {
      if (this.lives < STARTING_LIVES) {
        this.lives++;
        this.popups.push({ x: this.ship.x, y: this.ship.y - 22, text: arcadeText('+1 CORE LIFE', '+1 MẠNG'), color: '#6bf0b5', life: 0.95 });
      } else {
        this.ship.shield = true;
        this.popups.push({ x: this.ship.x, y: this.ship.y - 22, text: arcadeText('SHIELD UP', 'ĐÃ BẬT KHIÊN'), color: '#6bf0b5', life: 0.95 });
      }
    }
  }

  damageShip() {
    this.combo = 1;
    this.comboTimer = 0;

    if (this.ship.shield) {
      this.ship.shield = false;
      this.ship.invulnTimer = 1.0;
      this.addShake(3, 0.16);
      this.audio.play('SHIELD_BREAK');
      this.spawnExplosion(this.ship.x, this.ship.y, '#6bf0b5', 12);
      this.popups.push({ x: this.ship.x, y: this.ship.y - 20, text: arcadeText('SHIELD SAVED', 'KHIÊN ĐÃ ĐỠ ĐÒN'), color: '#6bf0b5', life: 0.85 });
      return;
    }

    this.lives--;
    if (this.ship.weaponLevel > 1) {
      this.ship.weaponLevel--;
    }
    this.addShake(5, 0.25);
    this.spawnExplosion(this.ship.x, this.ship.y, '#ff5e7d', 14);
    if (this.lives <= 0) {
      this.triggerGameOver();
    } else {
      this.ship.invulnTimer = 1.35;
      this.audio.play('LIFE_LOST');
    }
  }

  triggerGameOver() {
    this.lives = 0;
    this.state = 'lost';
    this.gameOverElapsed = 0;
    this.releaseControls();
    this.audio.stopBossMusic();
    this.audio.play('GAME_OVER');
    this.audio.playHighScoreIfNew(this.score);
    this.onGameOver?.();
  }

  spawnExplosion(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const speed = 45 + Math.random() * 120;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 26 * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
  }

  render() {
    const { ctx, width, height } = this;
    ctx.save();
    ctx.fillStyle = ARCADE_THEME.background;
    ctx.fillRect(0, 0, width, height);

    if (this.shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * 2 * this.shakeStrength;
      const sy = (Math.random() - 0.5) * 2 * this.shakeStrength;
      ctx.translate?.(sx, sy);
    }

    for (const star of this.stars) {
      ctx.fillStyle = 'rgba(130, 255, 240, 0.28)';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }

    ctx.strokeStyle = '#30465c';
    ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);

    ctx.fillStyle = ARCADE_THEME.scanlines;
    for (let y = ARENA.top; y < ARENA.bottom; y += 6) {
      ctx.fillRect(ARENA.left, y, ARENA.right - ARENA.left, 2);
    }

    this.renderHUD();
    this.renderEmpBeam();
    this.renderBarriers();
    this.renderUfo();
    this.renderEnemies();
    this.renderBoss();
    this.renderBullets();
    this.renderPowerups();
    this.renderShip();
    this.renderParticles();

    ctx.textAlign = 'center';
    if (this.state === 'boss-decision') {
      renderBossDecision(ctx, BOSS_DECISIONS[this.wave], this.decisionIndex, width, this.score, this.wave);
    } else if (this.state === 'extracted') {
      ctx.fillStyle = 'rgba(5, 12, 22, 0.86)';
      ctx.fillRect(ARENA.left + 1, ARENA.top + 1, ARENA.right - ARENA.left - 2, ARENA.bottom - ARENA.top - 2);
      ctx.fillStyle = '#76eade';
      ctx.font = 'bold 27px monospace';
      ctx.fillText(arcadeText('MISSION COMPLETE', 'HOÀN THÀNH NHIỆM VỤ'), width / 2, height * 0.49);
      ctx.fillStyle = '#edfaff';
      ctx.font = '18px monospace';
      ctx.fillText(`${arcadeText('FINAL SCORE', 'ĐIỂM CUỐI')} ${this.score}`, width / 2, height * 0.57);
      ctx.fillText(arcadeText('SPACE TO RESTART', 'SPACE CHƠI LẠI'), width / 2, height * 0.65);
    } else if (this.state === 'lost') {
      ctx.fillStyle = 'rgba(5, 12, 22, 0.72)';
      ctx.fillRect(ARENA.left + 1, ARENA.top + 1, ARENA.right - ARENA.left - 2, ARENA.bottom - ARENA.top - 2);
      ctx.fillStyle = '#ff5e7d';
      ctx.font = 'bold 30px monospace';
      const blinkVisible =
        this.gameOverElapsed % 1 < 0.5 ||
        globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (blinkVisible) ctx.fillText('GAME OVER', width / 2, height * 0.56);
      ctx.fillStyle = '#e8fbff';
      ctx.font = '18px monospace';
      ctx.fillText(arcadeText('SPACE TO RESTART', 'SPACE CHƠI LẠI'), width / 2, height * 0.64);
    } else if (this.storyIntroTimer > 0) {
      this.renderStoryIntro();
    } else if (this.bannerTimer > 0) {
      ctx.fillStyle = this.isBossWave() ? '#ffd166' : ARCADE_THEME.accent;
      ctx.font = 'bold 24px monospace';
      ctx.fillText(this.bannerText, width / 2, height * 0.58);
    }

    this.renderFooter();
    ctx.restore();
  }

  renderFooter() {
    const { ctx, width, height } = this;
    const y = height - 17;
    const font = '15px monospace';
    ctx.font = font;
    ctx.fillStyle = ARCADE_THEME.secondaryText;
    if (this.state === 'playing' && this.empCharge >= MAX_EMP_CHARGE) {
      const ready = arcadeText('↑ EMP READY', '↑ EMP SẴN SÀNG');
      const controls = arcadeText(' · SPACE FIRE · ESC MENU', ' · SPACE BẮN · ESC QUAY LẠI');
      const controlsWidth = ctx.measureText(controls).width;
      ctx.font = `bold ${font}`;
      const readyWidth = ctx.measureText(ready).width;
      const left = (width - readyWidth - controlsWidth) / 2;
      const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      ctx.textAlign = 'left';
      ctx.fillStyle = reducedMotion || this.empReadyElapsed % 1 < 0.5 ? EMP_READY_COLOR : EMP_READY_DIM;
      ctx.fillText(ready, left, y);
      ctx.font = font;
      ctx.fillStyle = ARCADE_THEME.secondaryText;
      ctx.fillText(controls, left + readyWidth, y);
      return;
    }

    ctx.textAlign = 'center';
    const footer = this.state === 'boss-decision' ? arcadeText('← → CHOOSE · SPACE CONFIRM · ESC MENU', '← → CHỌN · SPACE XÁC NHẬN · ESC QUAY LẠI') :
      this.state === 'extracted' ? arcadeText('ESC MENU', 'ESC QUAY LẠI') :
      arcadeText('← → MOVE · SPACE FIRE · ↑ EMP · ESC', '← → DI CHUYỂN · SPACE BẮN · ↑ EMP · ESC');
    ctx.fillText(footer, width / 2, y, width - 32);
  }

  renderStoryIntro() {
    const { ctx, width } = this;
    const elapsed = this.storyMaxIntro - this.storyIntroTimer;
    const lines = [
      arcadeText('[CENTRAL SERVER - SECTOR 04]', '[MÁY CHỦ TRUNG TÂM - KHU 04]'),
      arcadeText('[WARNING: SYSTEM BREACHED BY VIRUS WAVE]', '[CẢNH BÁO: VIRUS ĐÃ XÂM NHẬP]'),
      arcadeText('[NEURAL CORE FIGHTER - ENGAGED!]', '[CHIẾN HẠM NEURAL ĐÃ XUẤT KÍCH]'),
    ];

    ctx.save();
    // Subtle glitch static bars across the arena
    for (let i = 0; i < 6; i++) {
      const sy = ARENA.top + 18 + Math.random() * (ARENA.bottom - ARENA.top - 40);
      const sw = 60 + Math.random() * 220;
      const sx = ARENA.left + 12 + Math.random() * (ARENA.right - ARENA.left - sw - 24);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(83, 243, 255, 0.14)' : 'rgba(255, 94, 125, 0.14)';
      ctx.fillRect(sx, sy, sw, 2 + Math.random() * 3);
    }

    const boxX = ARENA.left + 16;
    const boxY = 232;
    const boxW = ARENA.right - ARENA.left - 32;
    ctx.fillStyle = 'rgba(7, 18, 30, 0.86)';
    ctx.fillRect(boxX, boxY, boxW, 88);
    ctx.strokeStyle = '#53f3ff';
    ctx.strokeRect(boxX, boxY, boxW, 88);

    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    const totalChars = Math.floor(elapsed * 58);
    let consumed = 0;

    lines.forEach((line, idx) => {
      const visible = Math.max(0, totalChars - consumed);
      consumed += line.length + 4;
      if (visible <= 0) return;

      const text = line.slice(0, visible);
      ctx.fillStyle = idx === 1 ? '#ff6b8b' : idx === 2 ? '#ffd166' : '#63e9d8';
      ctx.fillText(text, width / 2, boxY + 26 + idx * 23);
    });
    ctx.restore();
  }

  renderHUD() {
    const { ctx, width } = this;
    ctx.font = 'bold 21px monospace';
    ctx.fillStyle = ARCADE_THEME.accent;
    ctx.textAlign = 'left';
    ctx.fillText(String(this.score).padStart(4, '0'), 22, 34);

    // Compact EMP charge bar + Weapon tier badge under score
    const barW = 64;
    ctx.fillStyle = '#14243a';
    ctx.fillRect(22, 42, barW, 6);
    ctx.fillStyle = this.empCharge >= MAX_EMP_CHARGE ? EMP_READY_COLOR : '#4a859e';
    ctx.fillRect(22, 42, barW * (this.empCharge / MAX_EMP_CHARGE), 6);

    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = this.ship.weaponLevel >= 4 ? '#ffd166' : '#74f2be';
    ctx.fillText(`LV${this.ship.weaponLevel}`, 94, 49);

    ctx.font = 'bold 21px monospace';
    ctx.textAlign = 'center';
    const comboLabel = this.combo > 1 ? ` · x${this.combo}` : '';
    ctx.fillStyle = this.combo > 1 ? '#ffd166' : '#c6f8ff';
    ctx.fillText(`${arcadeText('WAVE', 'ĐỢT')} ${this.wave}${comboLabel}`, width / 2, 38);

    this.drawLives();
  }

  drawLives() {
    const pixel = 4;
    const iconWidth = HEART_PIXELS[0].length * pixel;
    const spacing = 7;
    const left = this.width - 22 - STARTING_LIVES * iconWidth - (STARTING_LIVES - 1) * spacing;

    for (let life = 0; life < STARTING_LIVES; life++) {
      const x = left + life * (iconWidth + spacing);
      this.ctx.fillStyle = life < this.lives ? '#ff809b' : '#34455d';
      HEART_PIXELS.forEach((row, y) => {
        for (let col = 0; col < row.length; col++) {
          if (row[col] === '#') {
            this.ctx.fillRect(x + col * pixel, 20 + y * pixel, pixel, pixel);
          }
        }
      });
    }
  }

  renderEmpBeam() {
    if (this.empBeamTimer <= 0) return;
    const { ctx } = this;
    const alpha = clamp(this.empBeamTimer / 0.28, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha * 0.45;
    ctx.fillStyle = '#53f3ff';
    ctx.fillRect(this.empBeamX - 44, ARENA.top + 2, 88, this.ship.y - ARENA.top);
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(this.empBeamX - 10, ARENA.top + 2, 20, this.ship.y - ARENA.top);
    ctx.restore();
  }

  renderBarriers() {
    for (const b of this.barriers) {
      if (b.hp <= 0) continue;
      this.ctx.fillStyle = `rgba(99, 233, 216, ${0.22 + (b.hp / b.maxHp) * 0.65})`;
      this.ctx.fillRect(b.x, b.y, b.width, b.height);
      this.ctx.fillStyle = '#d4ffff';
      this.ctx.fillRect(b.x + 2, b.y, b.width - 4, 2);
    }
  }

  renderUfo() {
    if (!this.ufo) return;
    this.renderPixelSprite(UFO_SPRITE, this.ufo.x, this.ufo.y, this.ufo.width, this.ufo.height, '#ffd166');
  }

  renderPixelSprite(sprite, x, y, width, height, color) {
    const rows = sprite.length;
    const cols = sprite[0].length;
    const pw = width / cols;
    const ph = height / rows;
    this.ctx.fillStyle = color;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (sprite[r][c] === '#') {
          this.ctx.fillRect(x + c * pw, y + r * ph, Math.ceil(pw), Math.ceil(ph));
        }
      }
    }
  }

  renderEnemies() {
    for (const enemy of this.enemies) {
      const spec = ENEMY_TYPES[enemy.type];
      const color = enemy.flashTimer > 0 ? '#ffffff' : enemy.diving ? '#ff5e7d' : enemy.color;
      this.renderPixelSprite(spec.sprite, enemy.x, enemy.y, enemy.width, enemy.height, color);
      if (enemy.maxHp > 1 && enemy.hp < enemy.maxHp) {
        this.ctx.fillStyle = '#1b2d42';
        this.ctx.fillRect(enemy.x, enemy.y - 5, enemy.width, 3);
        this.ctx.fillStyle = enemy.color;
        this.ctx.fillRect(enemy.x, enemy.y - 5, enemy.width * (enemy.hp / enemy.maxHp), 3);
      }
    }
  }

  renderBoss() {
    const boss = this.boss;
    if (!boss) return;
    renderBossEntity(this.ctx, boss, ARENA);
  }

  renderBullets() {
    for (const bullet of this.playerBullets) {
      if (bullet.wingman) {
        this.ctx.fillStyle = '#74b5ff';
        this.ctx.fillRect(bullet.x - 1.5, bullet.y - 6, 3, 10);
      } else if (this.ship.pierceTimer > 0) {
        this.ctx.fillStyle = '#d8b4fe';
        this.ctx.fillRect(bullet.x - 2.5, bullet.y - 10, 5, 16);
      } else if (bullet.heavy) {
        this.ctx.fillStyle = this.ship.overdriveTimer > 0 ? '#ffd166' : '#82fff0';
        this.ctx.fillRect(bullet.x - 3, bullet.y - 9, 6, 15);
      } else {
        this.ctx.fillStyle = this.ship.overdriveTimer > 0 ? '#ffd166' : '#53f3ff';
        this.ctx.fillRect(bullet.x - 2, bullet.y - 8, 4, 13);
      }
    }

    for (const bullet of this.enemyBullets) {
      this.ctx.fillStyle = bullet.color;
      this.ctx.beginPath();
      this.ctx.arc(bullet.x, bullet.y, 4, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  renderPowerups() {
    const { ctx } = this;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    for (const drop of this.powerups) {
      const meta = POWERUP_META[drop.type];
      ctx.fillStyle = '#0c1c2c';
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, drop.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = meta.color;
      ctx.fillText(meta.label, drop.x, drop.y + 4.5);
    }
    ctx.lineWidth = 1;
  }

  renderShip() {
    const { ctx, ship } = this;
    if (ship.invulnTimer > 0 && Math.floor(ship.invulnTimer * 14) % 2 === 0) {
      return;
    }

    const { x, y } = ship;
    if (ship.shield) {
      ctx.strokeStyle = 'rgba(107, 240, 181, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 2, 23, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }

    if (ship.wingmanTimer > 0) {
      ctx.fillStyle = '#74b5ff';
      for (const side of [-24, 24]) {
        ctx.fillRect(x + side - 3, y - 2, 6, 8);
      }
    }

    if (ship.muzzleFlash > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y - 16, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = this.ship.slowed ? '#c084fc' : ship.overdriveTimer > 0 ? '#ffd166' : ARCADE_THEME.accent;
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x + 17, y + 8);
    ctx.lineTo(x + 6, y + 5);
    ctx.lineTo(x, y + 10);
    ctx.lineTo(x - 6, y + 5);
    ctx.lineTo(x - 17, y + 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2.5, y - 4, 5, 7);

    const flicker = 4 + (Math.floor(performance.now?.() / 60) % 3);
    ctx.fillStyle = ship.pierceTimer > 0 ? '#c084fc' : '#ff809b';
    ctx.fillRect(x - 3, y + 10, 6, flicker);
  }

  renderParticles() {
    const { ctx } = this;
    for (const p of this.particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    for (const pop of this.popups) {
      ctx.globalAlpha = clamp(pop.life, 0, 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }
}
