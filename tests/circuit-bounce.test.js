import assert from 'node:assert/strict';
import test from 'node:test';
import { CircuitBounce } from '../js/games/CircuitBounce.js';

function newGame() {
  const game = new CircuitBounce({ width: 512, height: 512, getContext: () => ({}) });
  game.start();
  return game;
}

test('paddle moves with a held key, then launches the ball with Space', () => {
  const game = newGame();
  game.onKeyDown('ArrowRight');
  game.update(0.02);
  const paddleX = game.paddle.x;
  assert.ok(paddleX > 256);
  assert.equal(game.ball.x, paddleX);
  game.onKeyUp('ArrowRight');
  game.onKeyDown('Space');
  game.update(0.02);
  assert.equal(game.paddle.x, paddleX);
  assert.ok(game.ball.y < game.paddle.y - 7);
});

test('armored cells take two hits and clearing all circuits wins', () => {
  const game = newGame();
  const armored = game.cells.findIndex(cell => cell.energy === 2);
  game.hitCell(armored, 0, 0);
  assert.equal(game.cells[armored].energy, 1);
  assert.equal(game.score, 0);
  game.hitCell(armored, 0, 0);
  assert.equal(game.score, 100);
  for (let level = 0; level < 3; level++) {
    const cells = game.cells;
    while (game.cells === cells && cells.length) game.hitCell(0, 0, 0);
  }
  assert.equal(game.state, 'won');
  game.onKeyDown('Space');
  assert.equal(game.level, 0);
  assert.equal(game.score, 0);
});

test('missing the paddle costs one life and the last miss ends the game', () => {
  const game = newGame();
  for (let lives = 3; lives > 0; lives--) {
    game.onKeyDown('Space');
    Object.assign(game.ball, { x: 30, y: 520, vx: 0, vy: 300 });
    game.update(0.016);
    assert.equal(game.lives, lives - 1);
    assert.equal(game.state, lives > 1 ? 'serve' : 'lost');
  }
});

test('HUD shows the stage and dims one heart per lost life', () => {
  const game = newGame();
  const labels = [];
  const pixels = { '#ff809b': 0, '#34455d': 0 };
  game.lives = 2;
  game.ctx = {
    save() {}, restore() {}, strokeRect() {}, beginPath() {}, arc() {}, fill() {},
    fillText(text) { labels.push(text); },
    fillRect() { if (Object.hasOwn(pixels, this.fillStyle)) pixels[this.fillStyle]++; },
  };

  game.render();
  assert.ok(labels.includes('STAGE 1/3'));
  assert.ok(pixels['#34455d'] > 0);
  assert.equal(pixels['#ff809b'], pixels['#34455d'] * 2);
});

test('Game Over blinks while the restart instruction stays visible', () => {
  const game = newGame();
  const labels = [];
  game.ctx = {
    save() {}, restore() {}, strokeRect() {}, fillRect() {}, beginPath() {}, arc() {}, fill() {},
    fillText(text) { labels.push(text); },
  };

  game.lives = 1;
  game.onKeyDown('Space');
  Object.assign(game.ball, { y: 520, vy: 300 });
  game.update(0.016);

  for (const [delay, visible] of [[0, true], [0.6, false], [0.5, true]]) {
    labels.length = 0;
    game.update(delay);
    game.render();
    assert.equal(labels.includes('GAME OVER'), visible);
    assert.ok(labels.includes('SPACE TO RESTART'));
  }
});
