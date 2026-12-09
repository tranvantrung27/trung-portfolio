import { arcadeText } from '../config/arcade-language.js';
import { ARCADE_THEME } from '../config/arcade-theme.js';
import { BaseGame } from './BaseGame.js';
import { CircuitBounceAudio } from './circuit-bounce/audio.js';

const LEVELS = [
  ['..111..', '.11211.', '1122211', '.11211.', '..111..'],
  ['11...11', '211.112', '.12221.', '211.112', '11...11'],
  ['1111111', '22.1.22', '1122211', '.22.22.', '..111..'],
];
const PALETTE = [ARCADE_THEME.accent, '#74b5ff', '#ae93fa'];
const RADIUS = 7;
const STARTING_LIVES = 3;
const HEART_PIXELS = [
  '.##.##.',
  '#######',
  '#######',
  '.#####.',
  '..###..',
  '...#...',
];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** A paddle game about clearing three circuits of energy cells. */
export class CircuitBounce extends BaseGame {
  audio = new CircuitBounceAudio();

  start() {
    super.start();
    this.score = 0;
    this.lives = STARTING_LIVES;
    this.level = 0;
    this.paddle = { x: this.width / 2, y: this.height - 69, width: 96 };
    this.releaseControls();
    this.loadCircuit();
  }

  stop() {
    super.stop();
    this.releaseControls();
    this.audio.stop();
  }

  releaseControls() {
    this.left = false;
    this.right = false;
  }

  loadCircuit() {
    const layout = LEVELS[this.level];
    const cellWidth = (this.width - 90) / layout[0].length;
    this.cells = layout.flatMap((row, y) => [...row].flatMap((cell, x) => cell === '.' ? [] : [{
      x: 45 + x * cellWidth,
      y: 91 + y * 30,
      width: cellWidth - 5,
      height: 23,
      energy: Number(cell),
    }]));
    this.serveBall();
  }

  serveBall() {
    this.ball = { x: this.paddle.x, y: this.paddle.y - RADIUS, vx: 0, vy: 0 };
    this.state = 'serve';
  }

  onKeyDown(code) {
    if (code === 'ArrowLeft') this.left = true;
    if (code === 'ArrowRight') this.right = true;
    if (code !== 'Space') return;

    if (this.state === 'serve') {
      this.audio.unlock();
      this.ball.vx = 110;
      this.ball.vy = -280 - this.level * 35;
      this.state = 'playing';
    } else if (this.state === 'won' || this.state === 'lost') {
      this.start();
      this.onGameRestart?.();
    }
  }

  onKeyUp(code) {
    if (code === 'ArrowLeft') this.left = false;
    if (code === 'ArrowRight') this.right = false;
  }

  update(dt) {
    if (!this.isActive || this.state === 'won') return;
    if (this.state === 'lost') {
      this.gameOverElapsed += dt;
      return;
    }
    this.audio.beginFrame();
    const elapsed = Math.min(dt, 0.05);
    const direction = Number(this.right) - Number(this.left);
    const edge = this.paddle.width / 2 + 14;
    this.paddle.x = clamp(this.paddle.x + direction * 440 * elapsed, edge, this.width - edge);

    if (this.state === 'serve') {
      this.ball.x = this.paddle.x;
      return;
    }

    // Small steps keep the ball from crossing thin cells between frames.
    const steps = Math.ceil(elapsed * 240);
    for (let step = 0; step < steps && this.state === 'playing'; step++) {
      this.moveBall(elapsed / steps);
    }
  }

  moveBall(dt) {
    const { ball, paddle } = this;
    const previousX = ball.x;
    const previousY = ball.y;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    const minX = 14 + RADIUS;
    const maxX = this.width - minX;
    if (ball.x < minX || ball.x > maxX) {
      ball.x = clamp(ball.x, minX, maxX);
      ball.vx *= -1;
      this.audio.play('WALL_HIT');
    }
    if (ball.y < 60 + RADIUS) {
      ball.y = 60 + RADIUS;
      ball.vy = Math.abs(ball.vy);
      this.audio.play('WALL_HIT');
    }
    if (ball.vy > 0 && previousY + RADIUS <= paddle.y && ball.y + RADIUS >= paddle.y
        && Math.abs(ball.x - paddle.x) <= paddle.width / 2 + RADIUS) {
      const offset = clamp((ball.x - paddle.x) / (paddle.width / 2), -1, 1);
      const speed = Math.min(Math.hypot(ball.vx, ball.vy) + 10, 460);
      ball.y = paddle.y - RADIUS;
      ball.vx = speed * offset * 0.85;
      ball.vy = -Math.sqrt(speed ** 2 - ball.vx ** 2);
      this.audio.play('PADDLE_HIT');
    }

    const hit = this.cells.findIndex(cell => ball.x + RADIUS > cell.x && ball.x - RADIUS < cell.x + cell.width
      && ball.y + RADIUS > cell.y && ball.y - RADIUS < cell.y + cell.height);
    if (hit !== -1) this.hitCell(hit, previousX, previousY);

    if (ball.y - RADIUS > this.height) {
      this.lives--;
      if (this.lives === 0) {
        this.state = 'lost';
        this.gameOverElapsed = 0;
        this.audio.play('GAME_OVER');
        this.audio.playHighScoreIfNew(this.score);
        this.onGameOver?.();
      } else {
        this.audio.play('LIFE_LOST');
        this.serveBall();
      }
    }
  }

  hitCell(index, previousX, previousY) {
    const cell = this.cells[index];
    const { ball } = this;
    if (previousX + RADIUS <= cell.x || previousX - RADIUS >= cell.x + cell.width) {
      ball.x = previousX;
      ball.vx *= -1;
    } else {
      ball.y = previousY;
      ball.vy *= -1;
    }
    cell.energy--;
    if (cell.energy > 0) {
      this.audio.play('GOLD_BRICK_HIT');
      return;
    }
    this.cells.splice(index, 1);
    this.score += 100;
    this.audio.play('BRICK_BREAK');
    if (this.cells.length > 0) return;
    this.audio.play('LEVEL_COMPLETE');
    if (this.level + 1 === LEVELS.length) {
      this.state = 'won';
      this.audio.playHighScoreIfNew(this.score);
      this.onGameOver?.();
    } else {
      this.level++;
      this.loadCircuit();
    }
  }

  render() {
    const { ctx, width, height, paddle, ball } = this;
    const accent = PALETTE[this.level];
    ctx.save();
    ctx.fillStyle = ARCADE_THEME.background;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#30465c';
    ctx.strokeRect(14, 60, width - 28, height - 112);

    ctx.font = 'bold 22px monospace';
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.fillText(String(this.score).padStart(4, '0'), 22, 40);
    ctx.textAlign = 'center';
    ctx.fillText(`${arcadeText('STAGE', 'MÀN')} ${this.level + 1}/${LEVELS.length}`, width / 2, 40);
    this.drawLives();

    for (const cell of this.cells) {
      ctx.fillStyle = cell.energy > 1 ? '#f4b96f' : accent;
      ctx.fillRect(cell.x, cell.y, cell.width, cell.height);
      ctx.fillStyle = '#14243a';
      ctx.fillRect(cell.x + 7, cell.y + 9, cell.width - 14, 5);
    }

    ctx.fillStyle = accent;
    ctx.fillRect(paddle.x - paddle.width / 2, paddle.y, paddle.width, 10);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, RADIUS, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    if (this.state !== 'playing') {
      const message = { serve: arcadeText('SPACE TO LAUNCH', 'SPACE PHÁT BÓNG'), won: arcadeText('ALL STAGES CLEARED', 'ĐÃ QUA TẤT CẢ CÁC MÀN'), lost: 'GAME OVER' };
      ctx.font = 'bold 28px monospace';
      const showMessage = this.state !== 'lost' || this.gameOverElapsed % 1 < 0.5
        || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (showMessage) ctx.fillText(message[this.state], width / 2, height * 0.64);
      if (this.state !== 'serve') {
        ctx.font = '18px monospace';
        ctx.fillText(arcadeText('SPACE TO RESTART', 'SPACE CHƠI LẠI'), width / 2, height * 0.71);
      }
    }
    ctx.font = '18px monospace';
    ctx.fillStyle = ARCADE_THEME.secondaryText;
    ctx.fillText(arcadeText('← → MOVE  ·  ESC MENU', '← → DI CHUYỂN  ·  ESC QUAY LẠI'), width / 2, height - 17);
    ctx.restore();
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
        for (let column = 0; column < row.length; column++) {
          if (row[column] === '#') this.ctx.fillRect(x + column * pixel, 20 + y * pixel, pixel, pixel);
        }
      });
    }
  }
}
