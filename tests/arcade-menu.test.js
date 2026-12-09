import assert from 'node:assert/strict';
import test from 'node:test';
import { renderGameMenu } from '../js/games/GameMenu.js';
import { GAME_REGISTRY } from '../js/games/GameRegistry.js';

const canvas = { width: 512, height: 512 };

function draw(games, index) {
  const values = [];
  const rows = [];
  const rectangles = [];
  const outlines = [];
  const ctx = {
    save() {},
    restore() {},
    measureText: (value) => ({ width: value.length * 10 }),
    fillText(value, _x, y) {
      values.push(value);
      if (y >= 130 && y < 322) rows.push(value);
    },
    fillRect: (...rect) => rectangles.push(rect),
    strokeRect: (...rect) => outlines.push(rect),
  };
  renderGameMenu(ctx, canvas, games, index);
  return {
    values,
    rows,
    outlines,
    scrollThumb: rectangles.findLast(([x, , width]) => x === 476 && width === 4),
  };
}

test('renders the three registered titles without a game information panel', () => {
  const menu = draw(GAME_REGISTRY, 1);
  assert.deepEqual(menu.rows, ['SNAKE', '> CIRCUIT BOUNCE <', 'NEURAL INVADERS']);
  assert.ok(menu.values.includes('02/03'));
  assert.ok(!menu.values.includes('GAME INFORMATION'));
  assert.ok(!menu.values.includes(GAME_REGISTRY[1].description.en));
  assert.equal(menu.outlines.length, 1);
  assert.ok(menu.values.includes('BUILT BY TRUNG'));
  assert.ok(menu.values.includes('NO COINS. JUST SKILL.'));
  assert.equal(menu.scrollThumb, undefined);
});

test('keeps a rolling three-row window', () => {
  const fixtures = Array.from({ length: 6 }, (_, index) => ({
    name: `Fixture ${index + 1}`,
  }));
  const first = draw(fixtures, 0);
  const middle = draw(fixtures, 2);
  const last = draw(fixtures, 5);
  assert.deepEqual(first.rows, ['> FIXTURE 1 <', 'FIXTURE 2', 'FIXTURE 3']);
  assert.deepEqual(middle.rows, ['FIXTURE 2', '> FIXTURE 3 <', 'FIXTURE 4']);
  assert.deepEqual(last.rows, ['FIXTURE 4', 'FIXTURE 5', '> FIXTURE 6 <']);
  assert.ok(middle.values.includes('03/06'));
  assert.ok(last.values.includes('06/06'));
  assert.ok(first.scrollThumb[1] < middle.scrollThumb[1]);
  assert.ok(middle.scrollThumb[1] < last.scrollThumb[1]);
});

test('handles an empty list and bounds long titles', () => {
  const empty = draw([], 0);
  assert.equal(empty.outlines.length, 0);
  assert.ok(empty.values.includes('00/00'));
  assert.ok(empty.values.includes('No games available.'));

  const long = draw([{ name: 'Long title '.repeat(20) }], 0);
  assert.equal(long.rows.length, 1);
  assert.match(long.rows[0], /^> .+… </);
  assert.ok(long.rows[0].length * 10 <= 424);
});
