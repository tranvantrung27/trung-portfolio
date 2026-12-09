import { arcadeText } from '../../config/arcade-language.js';
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function getBossPhase(boss) {
  if (boss.parts) return 3 - boss.parts.filter((part) => part.hp > 0).length;
  const health = boss.hp / boss.maxHp;
  return health <= 0.35 ? 3 : health <= 0.7 ? 2 : 1;
}

export function getBossCoreBounds(boss) {
  return boss.parts ? { x: boss.x + 44, y: boss.y, width: 84, height: boss.height } : boss;
}

export function getBossArmorScale(boss) {
  return getBossDefinition(boss)?.armorScale(boss) ?? 1;
}

/**
 * Render a multi-color pixel sprite from an ASCII art grid + palette map.
 */
function drawPixelArt(ctx, sprite, palette, x, y, width, height, flash = false) {
  const rows = sprite.length;
  const cols = sprite[0].length;
  const pw = width / cols;
  const ph = height / rows;
  for (let r = 0; r < rows; r++) {
    const row = sprite[r];
    for (let c = 0; c < cols; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      ctx.fillStyle = flash ? '#ffffff' : palette[ch] ?? '#ffffff';
      ctx.fillRect(x + c * pw, y + r * ph, Math.ceil(pw), Math.ceil(ph));
    }
  }
}

const FIREWALL_SPRITE = [
  '.....GGGGGG.....',
  '...GGAAAAAAGG...',
  '..GAA######AAG..',
  '.GA##GGGGGG##AG.',
  'GA#GGCCCCCCGG#AG',
  'GA#GCCCCCCCCG#AG',
  'GA#GCCCCCCCCG#AG',
  'GA#GGCCCCCCGG#AG',
  '.GA##GGGGGG##AG.',
  '..GAA##RR##AAG..',
  '...GGARRRRAAGG..',
  '.....RRRRRR.....',
];

const HYDRA_CORE_SPRITE = [
  '...GG......GG...',
  '..GVVGGGGGGVVG..',
  '.GVVV######VVVG.',
  'GVV#GGCCCCGG#VVG',
  'GVV#GCCCCCCGGVVG',
  'GVV#GCCCCCCGGVVG',
  '.GV#GGGGGGGG#VG.',
  '..G##VV##VV##G..',
  '...GG#R##R#GG...',
  '.....R....R.....',
];

const HYDRA_TURRET_SPRITE = [
  '.GGGGGG.',
  'GBBBBBBG',
  'GB#CC#BG',
  'GBBBBBBG',
  '.GB##BG.',
  '..G##G..',
  '..RRRR..',
  '..GGGG..',
];

const OVERLORD_SPRITE = [
  '.....PPPPPP.....',
  '...PPVVVVVVPP...',
  '..PVV######VVP..',
  '.PV#PPCCCCPP#VP.',
  'PV#PCCWWWWCCP#VP',
  'PV#PCCCCCCCCP#VP',
  'PV#P#RR##RR#P#VP',
  '.PV##########VP.',
  '..PPV##PP##VPP..',
];

const BOSS_DEFINITIONS = [
  {
    id: 'firewall-core',
    name: 'FIREWALL CORE',
    accent: '#ff9248',
    warning: 'FIREWALL_WARNING',
    armorScale(boss) {
      return boss.gridLasers.some((laser) => laser.state === 'active') || boss.thermalWaves.length > 0 ? 0.55 : 1;
    },
    create(wave, loop, arena) {
      const hp = 124 + loop * 28;
      return {
        id: 'firewall-core',
        name: loop > 0 ? `FIREWALL CORE MK-${loop + 1}` : 'FIREWALL CORE',
        tier: Math.floor(wave / 3),
        loop,
        x: (arena.left + arena.right) / 2 - 52,
        y: 98,
        width: 104,
        height: 70,
        hp,
        maxHp: hp,
        vx: 82 + Math.min(loop * 24, 70),
        orbitAngle: 0,
        shootTimer: 0.9,
        gridTimer: 2.2,
        surgeTimer: 3.4,
        sweepSide: -1,
        gridLasers: [],
        thermalWaves: [],
        flashTimer: 0,
        announcedEnrage: false,
      };
    },
    update(game, boss, dt, arena, shipY) {
      const phase = getBossPhase(boss);
      const enraged = phase === 3;
      boss.orbitAngle += dt * (enraged ? 3.2 : 2.0);

      if (enraged && !boss.announcedEnrage) {
        boss.announcedEnrage = true;
        game.bannerText = arcadeText('THERMAL SURGE ACTIVE!', 'SÓNG NHIỆT!');
        game.bannerTimer = 1.25;
        game.addShake(4, 0.25);
      }

      const speedMult = [1, 1.18, 1.35][phase - 1];
      boss.x += boss.vx * speedMult * dt;
      if (boss.x <= arena.left + 18) {
        boss.x = arena.left + 18;
        boss.vx = Math.abs(boss.vx);
      } else if (boss.x + boss.width >= arena.right - 18) {
        boss.x = arena.right - 18 - boss.width;
        boss.vx = -Math.abs(boss.vx);
      }

      boss.gridTimer -= dt;
      if (boss.gridTimer <= 0 && boss.thermalWaves.length === 0) {
        boss.gridTimer = [5.2, 4.3, 3.65][phase - 1];
        const center = (arena.left + arena.right) / 2;
        const lanes = phase === 1 ? [center] : phase === 2 ? [center - 84, center + 84] :
          [center + boss.sweepSide * 148, center + boss.sweepSide * 55];
        const shift = phase < 3 ? (Math.random() - 0.5) * 44 : 0;
        if (enraged) boss.sweepSide *= -1;
        for (const [index, lx] of lanes.entries()) {
          boss.gridLasers.push({
            x: clamp(lx + shift, arena.left + 75, arena.right - 75),
            width: 14,
            state: 'telegraph',
            timer: enraged ? 0.72 + index * 0.65 : 0.9,
          });
        }
        game.audio.play('FIREWALL_CHARGE');
      }

      for (let i = boss.gridLasers.length - 1; i >= 0; i--) {
        const gl = boss.gridLasers[i];
        gl.timer -= dt;
        if (gl.state === 'telegraph' && gl.timer <= 0) {
          gl.state = 'active';
          gl.timer = enraged ? 1.25 : 1.75;
          game.audio.play('FIREWALL_LASER');
        } else if (gl.state === 'active') {
          if (
            game.ship.invulnTimer <= 0 &&
            Math.abs(game.ship.x - gl.x) <= gl.width / 2 + game.ship.width / 2 - 4
          ) {
            game.damageShip();
          }
          if (gl.timer <= 0) boss.gridLasers.splice(i, 1);
        }
      }

      boss.shootTimer -= dt;
      if (boss.shootTimer <= 0) {
        boss.shootTimer = [1.28, 1.06, 0.84][phase - 1];
        const cx = boss.x + boss.width / 2;
        const by = boss.y + boss.height;
        const speed = 195 + boss.loop * 22;
        for (const vx of phase === 1 ? [0] : [-75, 0, 75]) {
          game.enemyBullets.push({ x: cx, y: by, vx, vy: speed, color: '#ff9248' });
        }
      }

      if (enraged) {
        boss.surgeTimer -= dt;
        if (boss.surgeTimer <= 0 && boss.gridLasers.length === 0) {
          boss.surgeTimer = 5.6;
        const gapWidth = 134;
          const gapX = arena.left + 32 + Math.random() * (arena.right - arena.left - 64 - gapWidth);
          boss.thermalWaves.push({
            y: boss.y + boss.height,
            vy: 155 + boss.loop * 15,
            gapX,
            gapWidth,
            hit: false,
          });
        }
      }

      for (let i = boss.thermalWaves.length - 1; i >= 0; i--) {
        const wave = boss.thermalWaves[i];
        wave.y += wave.vy * dt;
        if (
          !wave.hit &&
          game.ship.invulnTimer <= 0 &&
          Math.abs(wave.y - shipY) <= 10
        ) {
          const inGap =
            game.ship.x - game.ship.width / 4 >= wave.gapX &&
            game.ship.x + game.ship.width / 4 <= wave.gapX + wave.gapWidth;
          if (!inGap) {
            wave.hit = true;
            game.damageShip();
          }
        }
        if (wave.y > arena.bottom) boss.thermalWaves.splice(i, 1);
      }
    },
    render(ctx, boss, arena) {
      const enraged = getBossPhase(boss) === 3;
      const cx = boss.x + boss.width / 2;
      const cy = boss.y + boss.height / 2;

      // Grid Lasers
      for (const gl of boss.gridLasers) {
        const top = arena.top + 44;
        const h = arena.bottom - top;
        ctx.fillStyle = '#2e3a49';
        ctx.fillRect(gl.x - 12, top - 8, 24, 10);
        ctx.fillStyle = gl.state === 'telegraph' ? '#ff9248' : '#fff3d6';
        ctx.fillRect(gl.x - 6, top - 5, 12, 4);
        if (gl.state === 'telegraph') {
          ctx.strokeStyle = 'rgba(255, 146, 72, 0.85)';
          ctx.strokeRect(gl.x - gl.width / 2, top, gl.width, h);
          ctx.fillStyle = 'rgba(255, 146, 72, 0.14)';
          ctx.fillRect(gl.x - gl.width / 2, top, gl.width, h);
        } else {
          ctx.fillStyle = 'rgba(255, 94, 58, 0.72)';
          ctx.fillRect(gl.x - gl.width / 2, top, gl.width, h);
          ctx.fillStyle = '#fff3d6';
          ctx.fillRect(gl.x - 3, top, 6, h);
        }
      }

      // Thermal Surge waves
      for (const wave of boss.thermalWaves) {
        ctx.fillStyle = '#ff5e3a';
        ctx.fillRect(arena.left + 2, wave.y - 4, Math.max(0, wave.gapX - arena.left - 2), 8);
        const rightStart = wave.gapX + wave.gapWidth;
        ctx.fillRect(rightStart, wave.y - 4, Math.max(0, arena.right - 2 - rightStart), 8);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(arena.left + 2, wave.y - 1, Math.max(0, wave.gapX - arena.left - 2), 2);
        ctx.fillRect(rightStart, wave.y - 1, Math.max(0, arena.right - 2 - rightStart), 2);
      }

      // Rotating energy containment ring behind fortress
      ctx.save();
      ctx.strokeStyle = enraged ? 'rgba(255, 77, 109, 0.65)' : 'rgba(255, 180, 72, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 46, boss.orbitAngle, boss.orbitAngle + Math.PI * 1.45);
      ctx.stroke();

      // Detailed Pixel-Art Firewall Core Fortress
      const palette = {
        '#': '#1b2b3d',
        A: enraged ? '#d9384a' : '#d96b27',
        G: '#ffd166',
        C: enraged ? '#ffeb99' : '#53f3ff',
        R: '#ff4d6d',
      };
      drawPixelArt(
        ctx,
        FIREWALL_SPRITE,
        palette,
        boss.x + 12,
        boss.y + 4,
        boss.width - 24,
        boss.height - 8,
        boss.flashTimer > 0
      );

      // 6 Orbiting beveled thermal shield plates
      for (let i = 0; i < 6; i++) {
        const a = boss.orbitAngle + (i * Math.PI * 2) / 6;
        const sx = cx + Math.cos(a) * 48;
        const sy = cy + Math.sin(a) * 30;
        ctx.fillStyle = '#24374a';
        ctx.fillRect(sx - 8, sy - 4, 16, 8);
        ctx.fillStyle = enraged ? '#ff5e7d' : '#ffd166';
        ctx.fillRect(sx - 6, sy - 2, 12, 4);
      }
      ctx.restore();
    },
  },
  {
    id: 'hydra-twin-turret',
    name: 'HYDRA TWIN-TURRET',
    accent: '#53f3ff',
    warning: 'HYDRA_WARNING',
    armorScale(boss) {
      if (getBossPhase(boss) < 3) return 0;
      // The core vents heat during the pause after each four-shot barrage.
      return boss.vortexVolley < 1 || boss.vortexVolley % 4 !== 0 ? 0.46 : 1;
    },
    create(wave, loop, arena) {
      const coreHp = 196 + loop * 32;
      const turretHp = 15 + loop * 6;
      return {
        id: 'hydra-twin-turret',
        name: loop > 0 ? `HYDRA TWIN-TURRET MK-${loop + 1}` : 'HYDRA TWIN-TURRET',
        tier: Math.floor(wave / 3),
        loop,
        x: (arena.left + arena.right) / 2 - 86,
        y: 98,
        width: 172,
        height: 60,
        hp: coreHp,
        maxHp: coreHp,
        vx: 76 + Math.min(loop * 20, 65),
        shootTimer: 0.85,
        turretTimer: 1.25,
        nextTurretIndex: 0,
        chargingTurret: null,
        turretCharge: 0,
        vortexVolley: 0,
        spiralAngle: 0,
        flashTimer: 0,
        announcedEnrage: false,
        parts: [
          {
            side: 'left',
            offsetX: 0,
            offsetY: 16,
            width: 38,
            height: 40,
            hp: turretHp,
            maxHp: turretHp,
            flashTimer: 0,
          },
          {
            side: 'right',
            offsetX: 134,
            offsetY: 16,
            width: 38,
            height: 40,
            hp: turretHp,
            maxHp: turretHp,
            flashTimer: 0,
          },
        ],
      };
    },
    getSubParts(boss) {
      return boss.parts
        .filter((p) => p.hp > 0)
        .map((p) => ({
          part: p,
          x: boss.x + p.offsetX,
          y: boss.y + p.offsetY,
          width: p.width,
          height: p.height,
        }));
    },
    update(game, boss, dt, arena) {
      for (const part of boss.parts) {
        if (part.flashTimer > 0) part.flashTimer = Math.max(0, part.flashTimer - dt);
      }
      const aliveTurrets = boss.parts.filter((p) => p.hp > 0);
      const phase = 3 - aliveTurrets.length;
      const enraged = phase === 3;

      if (enraged && !boss.announcedEnrage) {
        boss.announcedEnrage = true;
        game.bannerText = arcadeText('TURRETS DOWN · HYDRA VORTEX!', 'Ụ PHÁO ĐÃ HẠ · XOÁY HYDRA!');
        game.bannerTimer = 1.25;
        game.addShake(4, 0.24);
      }

      const speedMult = [1, 1.16, 1.38][phase - 1];
      boss.x += boss.vx * speedMult * dt;
      if (boss.x <= arena.left + 12) {
        boss.x = arena.left + 12;
        boss.vx = Math.abs(boss.vx);
      } else if (boss.x + boss.width >= arena.right - 12) {
        boss.x = arena.right - 12 - boss.width;
        boss.vx = -Math.abs(boss.vx);
      }

      if (aliveTurrets.length > 0) {
        if (boss.chargingTurret) {
          boss.turretCharge -= dt;
          if (boss.chargingTurret.hp <= 0) boss.chargingTurret = null;
        } else {
          boss.turretTimer -= dt;
          if (boss.turretTimer <= 0) {
            boss.chargingTurret = aliveTurrets[boss.nextTurretIndex++ % aliveTurrets.length];
            boss.turretCharge = 0.3;
            game.audio.play('HYDRA_CANNON', boss.chargingTurret.side === 'left' ? 0.9 : 1.12);
          }
        }
        if (boss.chargingTurret && boss.turretCharge <= 0) {
          boss.turretTimer = phase === 2 ? 0.72 : 1.05;
          const speed = 205 + boss.loop * 20;
          const part = boss.chargingTurret;
          boss.chargingTurret = null;
          const tx = boss.x + part.offsetX + part.width / 2;
          const ty = boss.y + part.offsetY + part.height;
          const crossVx = part.side === 'left' ? 125 : -125;
          game.enemyBullets.push(
            { x: tx, y: ty, vx: crossVx, vy: speed, color: '#53f3ff', bouncesLeft: 1 },
            { x: tx, y: ty, vx: -crossVx * 0.75, vy: speed + 20, color: '#ffd166', bouncesLeft: 1 }
          );
        }
      } else {
        boss.chargingTurret = null;
      }

      boss.shootTimer -= dt;
      if (phase >= 2 && boss.shootTimer <= 0) {
        const cx = boss.x + boss.width / 2;
        const by = boss.y + boss.height;
        if (enraged) {
          boss.shootTimer = ++boss.vortexVolley % 4 === 0 ? 1.25 : 0.42;
          boss.spiralAngle += 0.52;
          const speed = 235 + boss.loop * 18;
          for (let k = 0; k < 3; k++) {
            const a = boss.spiralAngle + (k * Math.PI * 2) / 3;
            const vx = Math.cos(a) * 175;
            const vy = 150 + Math.abs(Math.sin(a)) * (speed - 110);
            game.enemyBullets.push({ x: cx, y: by - 4, vx, vy, color: '#ff5e7d' });
          }
        } else {
          boss.shootTimer = 0.95;
          const dx = clamp(game.ship.x - cx, -110, 110);
          game.enemyBullets.push(
            { x: cx - 12, y: by, vx: dx * 0.35 - 35, vy: 220, color: '#ff5e7d' },
            { x: cx + 12, y: by, vx: dx * 0.35 + 35, vy: 220, color: '#ff5e7d' }
          );
        }
      }
    },
    render(ctx, boss) {
      const enraged = getBossPhase(boss) === 3;
      const cx = boss.x + boss.width / 2;

      // Armored wing energy conduits linking Core & Turrets
      ctx.fillStyle = '#1b3550';
      ctx.fillRect(boss.x + 22, boss.y + 24, boss.width - 44, 14);
      ctx.fillStyle = enraged ? '#ff5e7d' : '#53f3ff';
      ctx.fillRect(boss.x + 22, boss.y + 29, boss.width - 44, 3);

      // Side Turrets (detailed pixel-art cannons or sparking destroyed mounts)
      const turretPalette = {
        '#': '#1b2d42',
        G: '#ffd166',
        B: '#3a86ff',
        C: '#53f3ff',
        R: '#ff5e7d',
      };
      for (const part of boss.parts) {
        const px = boss.x + part.offsetX;
        const py = boss.y + part.offsetY;
        if (part.hp > 0) {
          drawPixelArt(
            ctx,
            HYDRA_TURRET_SPRITE,
            turretPalette,
            px,
            py,
            part.width,
            part.height,
            part.flashTimer > 0
          );
          ctx.fillStyle = '#102235';
          ctx.fillRect(px + 2, py - 6, part.width - 4, 4);
          ctx.fillStyle = '#53f3ff';
          ctx.fillRect(px + 2, py - 6, (part.width - 4) * (part.hp / part.maxHp), 4);
          if (boss.chargingTurret === part) {
            ctx.strokeStyle = '#ffe1a0';
            ctx.strokeRect(px, py, part.width, part.height);
          }
        } else {
          ctx.fillStyle = '#1e2836';
          ctx.fillRect(px + 8, py + 6, part.width - 16, 16);
          ctx.fillStyle = '#ff6b4a';
          ctx.fillRect(px + 14, py + 12, 8, 4);
        }
      }

      // Detailed Pixel-Art Central Command Battleship Core
      const corePalette = {
        '#': '#16253b',
        G: '#a8dadc',
        V: enraged ? '#ff4d6d' : '#7b6dff',
        C: enraged ? '#ffd166' : '#53f3ff',
        R: '#ff809b',
      };
      drawPixelArt(
        ctx,
        HYDRA_CORE_SPRITE,
        corePalette,
        cx - 42,
        boss.y,
        84,
        boss.height,
        boss.flashTimer > 0
      );
    },
  },
  {
    id: 'neural-overlord',
    name: 'NEURAL OVERLORD',
    accent: '#c084fc',
    warning: 'OVERLORD_WARNING',
    armorScale(boss) {
      if (boss.laserState !== 'idle' || boss.phaseArmorTimer > 0) return 0.38;
      return 1;
    },
    create(wave, loop, arena) {
      const hp = 288 + loop * 38;
      return {
        id: 'neural-overlord',
        name: loop > 0 ? `NEURAL OVERLORD MK-${loop + 1}` : 'NEURAL OVERLORD',
        tier: Math.floor(wave / 3),
        loop,
        x: (arena.left + arena.right) / 2 - 58,
        y: 98,
        width: 116,
        height: 66,
        hp,
        maxHp: hp,
        vx: 92,
        teleportTimer: 3.1,
        teleportWarning: false,
        phaseArmorTimer: 1.25,
        trapTimer: 2.2,
        shootTimer: 0.9,
        summonTimer: 2.5,
        laserState: 'idle',
        laserTimer: 0,
        laserCooldown: 2.4,
        laserX: (arena.left + arena.right) / 2,
        glitchZones: [],
        pulsePhase: 0,
        flashTimer: 0,
        announcedEnrage: false,
      };
    },
    update(game, boss, dt, arena, shipY) {
      const phase = getBossPhase(boss);
      const enraged = phase === 3;
      boss.phaseArmorTimer = Math.max(0, boss.phaseArmorTimer - dt);
      boss.pulsePhase += dt * (enraged ? 7 : 4);

      if (enraged && !boss.announcedEnrage) {
        boss.announcedEnrage = true;
        game.bannerText = 'CORRUPTION';
        game.bannerTimer = 1.25;
        game.addShake(5, 0.3);
      }

      for (let i = boss.glitchZones.length - 1; i >= 0; i--) {
        boss.glitchZones[i].warning = Math.max(0, boss.glitchZones[i].warning - dt);
        boss.glitchZones[i].timer -= dt;
        if (boss.glitchZones[i].timer <= 0) {
          boss.glitchZones.splice(i, 1);
        }
      }

      for (let i = game.enemies.length - 1; i >= 0; i--) {
        const e = game.enemies[i];
        if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - dt);
        e.x += e.diveVx * dt;
        e.y += e.diveVy * dt;
        e.diveVx = clamp(e.diveVx + (game.ship.x - (e.x + e.width / 2)) * 1.15 * dt, -155, 155);

        const shipRect = {
          x: game.ship.x - game.ship.width / 2 + 4,
          y: shipY - 10,
          width: game.ship.width - 8,
          height: game.ship.height,
        };
        if (game.ship.invulnTimer <= 0 && game.rectsOverlap(e, shipRect)) {
          game.enemies.splice(i, 1);
          game.damageShip();
          continue;
        }
        if (e.y > arena.bottom - 4) game.enemies.splice(i, 1);
      }

      if (phase >= 2 && boss.laserState === 'idle') boss.trapTimer -= dt;
      if (boss.trapTimer <= 0 && boss.laserState === 'idle' && boss.laserCooldown > 0.8) {
        boss.trapTimer = enraged ? 3.8 : 5.2;
        const zoneW = 86;
        const zoneX = clamp(
          game.ship.x - zoneW / 2 + (Math.random() - 0.5) * 60,
          arena.left + 12,
          arena.right - 12 - zoneW
        );
        boss.glitchZones = [{
          x: zoneX,
          y: shipY - 14,
          width: zoneW,
          height: 36,
          warning: 0.6,
          timer: 3.7,
        }];
        game.audio.play('OVERLORD_SLOW');
      }

      if (boss.laserState === 'telegraph') {
        boss.laserTimer -= dt;
        boss.laserX += clamp(game.ship.x - boss.laserX, -70 * dt, 70 * dt);
        if (boss.laserTimer <= 0) {
          boss.laserState = 'firing';
          boss.laserTimer = 0.9;
          game.addShake(5, 0.45);
          game.audio.play('OVERLORD_LASER');
        }
        return;
      }

      if (boss.laserState === 'firing') {
        boss.laserTimer -= dt;
        boss.laserX += clamp(game.ship.x - boss.laserX, -70 * dt, 70 * dt);
        if (
          game.ship.invulnTimer <= 0 &&
          Math.abs(game.ship.x - boss.laserX) <= 20 + game.ship.width / 2 - 4
        ) {
          game.damageShip();
        }
        if (boss.laserTimer <= 0) {
          boss.laserState = 'idle';
          boss.shootTimer = 0.65;
        }
        return;
      }

      boss.teleportTimer -= dt;
      if (boss.teleportTimer <= 0.34 && !boss.teleportWarning) {
        boss.teleportWarning = true;
        game.audio.play('OVERLORD_TELEPORT');
      }
      if (boss.teleportTimer <= 0) {
        boss.teleportWarning = false;
        boss.teleportTimer = [3.6, 2.8, 2.25][phase - 1];
        boss.phaseArmorTimer = [2.15, 1.85, 1.35][phase - 1];
        game.spawnExplosion(boss.x + boss.width / 2, boss.y + boss.height / 2, '#c084fc', 12);
        boss.x = arena.left + 20 + Math.random() * (arena.right - arena.left - 40 - boss.width);
        const cx = boss.x + boss.width / 2;
        const by = boss.y + boss.height;
        game.spawnExplosion(cx, by - 25, '#53f3ff', 12);
        const speed = 210 + boss.loop * 22;
        const aim = clamp((game.ship.x - cx) * 0.32, -72, 72);
        for (const vx of [aim - 95, aim - 30, aim + 30, aim + 95]) {
          game.enemyBullets.push({ x: cx, y: by, vx, vy: speed, color: '#c084fc' });
        }
      }

      boss.x += boss.vx * dt;
      if (boss.x <= arena.left + 16) {
        boss.x = arena.left + 16;
        boss.vx = Math.abs(boss.vx);
      } else if (boss.x + boss.width >= arena.right - 16) {
        boss.x = arena.right - 16 - boss.width;
        boss.vx = -Math.abs(boss.vx);
      }

      if (phase >= 2) boss.laserCooldown -= dt;
      if (boss.laserCooldown <= 0 && !boss.teleportWarning) {
        boss.laserCooldown = enraged ? 3.15 : 4.5;
        boss.laserState = 'telegraph';
        boss.laserTimer = enraged ? 0.95 : 1.12;
        boss.laserX = clamp(game.ship.x, arena.left + 44, arena.right - 44);
        game.audio.play('OVERLORD_CHARGE');
        return;
      }

      boss.shootTimer -= dt;
      if (boss.shootTimer <= 0) {
        boss.shootTimer = [1.35, 1.05, 0.82][phase - 1];
        const cx = boss.x + boss.width / 2;
        const by = boss.y + boss.height;
        const dx = clamp(game.ship.x - cx, -130, 130);
        game.enemyBullets.push(
          { x: cx, y: by, vx: dx * 0.48, vy: 240, color: '#53f3ff' },
          { x: cx, y: by, vx: dx * 0.48 - 55, vy: 225, color: '#c084fc' },
          { x: cx, y: by, vx: dx * 0.48 + 55, vy: 225, color: '#c084fc' }
        );
      }

      if (enraged) {
        boss.summonTimer -= dt;
        if (boss.summonTimer <= 0 && boss.laserCooldown > 1.1 && game.enemies.length < 2) {
          boss.summonTimer = 3.2;
          const cx = clamp(
            boss.x + boss.width / 2 + (Math.random() - 0.5) * 90,
            arena.left + 20,
            arena.right - 46
          );
          game.enemies.push({
            type: 'glitch',
            x: cx,
            y: boss.y + boss.height + 6,
            width: 26,
            height: 18,
            hp: 2,
            maxHp: 2,
            points: 250,
            color: '#c084fc',
            flashTimer: 0,
            diving: true,
            diveVx: clamp((game.ship.x - cx) * 0.45, -110, 110),
            diveVy: 180 + boss.loop * 15,
          });
        }
      }
    },
    render(ctx, boss, arena) {
      const enraged = getBossPhase(boss) === 3;
      const cx = boss.x + boss.width / 2;

      // Glitch Data Trap Zones
      for (const zone of boss.glitchZones) {
        ctx.fillStyle = zone.warning > 0 ? 'rgba(167, 139, 250, 0.10)' : 'rgba(167, 139, 250, 0.24)';
        ctx.fillRect(zone.x, zone.y, zone.width, zone.height);
        ctx.strokeStyle = '#c084fc';
        ctx.strokeRect(zone.x, zone.y, zone.width, zone.height);
        ctx.fillStyle = '#e9d5ff';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(zone.warning > 0
          ? arcadeText('GLITCH INBOUND', 'SẮP LÀM CHẬM')
          : arcadeText('GLITCH SLOW', 'VÙNG LÀM CHẬM'), zone.x + zone.width / 2, zone.y + 12);
      }

      // Tracking Mega Laser
      const beamTop = boss.y + boss.height;
      if (boss.laserState === 'telegraph') {
        ctx.strokeStyle = '#e879f9';
        ctx.strokeRect(boss.laserX - 20, beamTop, 40, arena.bottom - beamTop);
        ctx.fillStyle = 'rgba(232, 121, 249, 0.16)';
        ctx.fillRect(boss.laserX - 20, beamTop, 40, arena.bottom - beamTop);
      } else if (boss.laserState === 'firing') {
        ctx.fillStyle = 'rgba(217, 70, 239, 0.72)';
        ctx.fillRect(boss.laserX - 20, beamTop, 40, arena.bottom - beamTop);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(boss.laserX - 7, beamTop, 14, arena.bottom - beamTop);
      }

      // Articulated undulating cyber tendrils
      for (let t = -2; t <= 2; t++) {
        const baseX = cx + t * 20;
        const baseY = boss.y + 42;
        for (let seg = 0; seg < 4; seg++) {
          const sway = Math.sin(boss.pulsePhase + t * 0.9 + seg * 0.7) * (3 + seg * 1.4);
          const sw = 8 - seg * 1.4;
          ctx.fillStyle = seg === 3 ? '#53f3ff' : enraged ? '#f472b6' : '#8b5cf6';
          ctx.fillRect(baseX - sw / 2 + sway, baseY + seg * 6, sw, 5);
        }
      }

      // Detailed Pixel-Art Cyber-Kraken Brain Cranium
      const overlordPalette = {
        '#': '#1c1238',
        P: enraged ? '#e879f9' : '#7c3aed',
        V: enraged ? '#f472b6' : '#a78bfa',
        C: '#53f3ff',
        W: '#ffffff',
        R: '#ff4d6d',
      };
      drawPixelArt(
        ctx,
        OVERLORD_SPRITE,
        overlordPalette,
        boss.x + 8,
        boss.y + 2,
        boss.width - 16,
        46,
        boss.flashTimer > 0 || boss.teleportWarning
      );
    },
  },
];

export function createBossForWave(wave, arena) {
  const bossTier = Math.floor(wave / 3);
  const index = (bossTier - 1) % BOSS_DEFINITIONS.length;
  const loop = Math.floor((bossTier - 1) / BOSS_DEFINITIONS.length);
  const boss = BOSS_DEFINITIONS[index].create(wave, loop, arena);
  boss.introTimer = 2.65;
  boss.maxIntro = boss.introTimer;
  boss.targetY = boss.y;
  boss.y = arena.top - boss.height;
  return boss;
}

export function getBossDefinition(boss) {
  return BOSS_DEFINITIONS.find((def) => def.id === boss?.id);
}

export function getBossSubParts(boss) {
  const def = getBossDefinition(boss);
  return def?.getSubParts ? def.getSubParts(boss) : [];
}

export function updateBossBehavior(game, boss, dt, arena, shipY) {
  if (boss.introTimer > 0) {
    boss.introTimer = Math.max(0, boss.introTimer - dt);
    const progress = 1 - boss.introTimer / Math.max(0.01, boss.maxIntro);
    const travel = clamp((progress - 0.17) / 0.64, 0, 1);
    const eased = 1 - (1 - travel) ** 3;
    const startY = arena.top - boss.height;
    boss.y = startY + (boss.targetY - startY) * eased;
    if (boss.orbitAngle !== undefined) boss.orbitAngle += dt * 2.2;
    if (boss.pulsePhase !== undefined) boss.pulsePhase += dt * 4;
    if (boss.introTimer === 0) {
      game.bannerText = arcadeText('FIGHT!', 'CHIẾN ĐẤU!');
      game.bannerTimer = 0.72;
    }
    return;
  }

  const def = getBossDefinition(boss);
  if (def) def.update(game, boss, dt, arena, shipY);
}

export function renderBossEntity(ctx, boss, arena) {
  const def = getBossDefinition(boss);
  if (!def) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(arena.left, arena.top, arena.right - arena.left, arena.bottom - arena.top);
  ctx.clip();
  def.render(ctx, boss, arena);
  ctx.restore();

  const inIntro = boss.introTimer > 0;
  const introProgress = inIntro
    ? 1 - boss.introTimer / Math.max(0.01, boss.maxIntro)
    : 1;
  const slideEase = 1 - (1 - introProgress) ** 3;

  // Dramatic sliding & charging Mega-Boss HP bar cleanly tucked inside arena top
  const phase = getBossPhase(boss);
  const enraged = phase === 3;
  const barW = 316;
  const barX = 256 - barW / 2;
  const barY = 58 + 20 * slideEase;
  const fillRatio = inIntro
    ? clamp((introProgress - 0.2) / 0.8, 0, 1)
    : clamp(boss.hp / boss.maxHp, 0, 1);

  ctx.save();
  ctx.fillStyle = '#0c1828';
  ctx.fillRect(barX, barY, barW, 9);
  ctx.fillStyle = enraged ? '#ff3b6b' : def.accent;
  ctx.fillRect(barX, barY, barW * fillRatio, 9);

  ctx.fillStyle = 'rgba(7, 16, 28, 0.55)';
  for (let s = 1; s < 8; s++) {
    ctx.fillRect(barX + (barW * s) / 8, barY, 2, 9);
  }
  ctx.strokeStyle = enraged ? '#ffd166' : '#d8f4ff';
  ctx.strokeRect(barX, barY, barW, 9);

  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = enraged ? '#ffd166' : '#e8fbff';
  ctx.fillText(boss.name, 256, barY - 4);

  if (inIntro) {
    const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const flash = reducedMotion ? 0.4 : 0.5 + 0.5 * Math.sin(introProgress * Math.PI * 10);
    ctx.fillStyle = `rgba(255, 36, 72, ${0.08 + flash * 0.16})`;
    ctx.fillRect(arena.left + 1, arena.top + 1, arena.right - arena.left - 2, arena.bottom - arena.top - 2);
    ctx.strokeStyle = `rgba(255, 68, 96, ${0.45 + flash * 0.55})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(arena.left + 2, arena.top + 2, arena.right - arena.left - 4, arena.bottom - arena.top - 4);
    ctx.lineWidth = 1;

    ctx.fillStyle = 'rgba(18, 6, 14, 0.84)';
    ctx.fillRect(arena.left + 16, 224, arena.right - arena.left - 32, 66);
    ctx.strokeStyle = '#ff4d6d';
    ctx.strokeRect(arena.left + 16, 224, arena.right - arena.left - 32, 66);

    ctx.font = 'bold 19px monospace';
    ctx.fillStyle = flash > 0.4 ? '#ff4d6d' : '#ffd166';
    const warning = introProgress < 0.25;
    ctx.fillText(warning
      ? arcadeText('▲ WARNING: MEGA-BOSS INBOUND ▲', '▲ CẢNH BÁO: TRÙM ĐANG ĐẾN ▲')
      : arcadeText('INVULNERABLE', 'ĐANG ĐƯỢC BẢO HỘ'), 256, 250);

    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#e8fbff';
    ctx.fillText(
      warning
        ? arcadeText(`[IDENTIFYING: ${boss.name} // THREAT LEVEL: MAXIMUM]`, `[${boss.name} // MỨC ĐE DỌA: TỐI ĐA]`)
        : `${arcadeText('CORE CHARGING', 'NẠP MÁU')} · ${Math.floor(fillRatio * 100)}%`,
      256,
      274
    );
  } else {
    ctx.fillStyle = '#b5ccdc';
    const label = `${arcadeText('PHASE', 'GIAI ĐOẠN')} ${phase}/3`;
    const armorScale = getBossArmorScale(boss);
    const armor = armorScale === 0
      ? arcadeText(' · CORE SHIELDED', ' · LÕI CÓ KHIÊN')
      : armorScale < 1
        ? arcadeText(' · CORE ARMORED', ' · LÕI BỌC GIÁP')
        : arcadeText(' · CORE EXPOSED', ' · LÕI LỘ DIỆN');
    ctx.fillText(label + armor, 256, barY + 20);
  }
  ctx.restore();
}
