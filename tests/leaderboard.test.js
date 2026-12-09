import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GameLeaderboard,
  LEADERBOARD_COLLECTION,
  LEADERBOARD_GAMES,
  SCORES_SUBCOLLECTION,
  TOP_LEADERBOARD_LIMIT,
  normalizePlayerName,
} from '../js/managers/GameLeaderboard.js';
import { LeaderboardManager } from '../js/managers/LeaderboardManager.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

function createFakeElement(tag = 'div') {
  const classes = new Set();
  const attrs = new Map();
  const children = [];
  return {
    tagName: tag.toUpperCase(),
    className: '',
    textContent: '',
    value: '',
    dataset: {},
    style: {},
    children,
    classList: {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      toggle: (name, force) => {
        const shouldAdd = force === undefined ? !classes.has(name) : Boolean(force);
        if (shouldAdd) classes.add(name);
        else classes.delete(name);
        return shouldAdd;
      },
      contains: (name) => classes.has(name),
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    append: (...nodes) => children.push(...nodes),
    replaceChildren: (...nodes) => {
      children.length = 0;
      children.push(...nodes);
    },
    addEventListener: () => {},
    focus: () => {},
    querySelector: (selector) => {
      const cls = selector.startsWith('.') ? selector.slice(1) : null;
      if (!cls) return null;
      return children.find((child) => child.className === cls) ?? null;
    },
  };
}

function attachFakeDOM() {
  const rank = createFakeElement('span');
  rank.className = 'rank';
  const name = createFakeElement('span');
  name.className = 'name';
  const score = createFakeElement('span');
  score.className = 'score';

  const userRow = createFakeElement('div');
  userRow.classList.add('hidden');
  userRow.append(rank, name, score);

  const elements = {
    'arcade-leaderboard': createFakeElement('div'),
    'leaderboard-title': createFakeElement('h3'),
    'leaderboard-status': createFakeElement('div'),
    'leaderboard-plays': createFakeElement('div'),
    'leaderboard-list': createFakeElement('div'),
    'total-plays': createFakeElement('span'),
    'user-status-row': userRow,
    'score-modal': createFakeElement('div'),
    'player-name': createFakeElement('input'),
    'leaderboard-submit-description': createFakeElement('p'),
    'btn-submit-score': createFakeElement('button'),
    'btn-skip-score': createFakeElement('button'),
    'profanity-warning': createFakeElement('div'),
  };
  elements['score-modal'].classList.add('hidden');
  elements['profanity-warning'].classList.add('hidden');

  globalThis.document = {
    getElementById: (id) => elements[id] ?? null,
    createElement: (tag) => createFakeElement(tag),
  };
  return elements;
}

test('Firestore leaderboard hierarchy constants use leaderboards/{gameId}/scores and Top 5 limit', () => {
  assert.equal(LEADERBOARD_COLLECTION, 'leaderboards');
  assert.equal(SCORES_SUBCOLLECTION, 'scores');
  assert.equal(TOP_LEADERBOARD_LIMIT, 5);
  assert.deepEqual(Object.keys(LEADERBOARD_GAMES), ['snake', 'circuit-bounce', 'neural-invaders']);
  assert.equal(normalizePlayerName('  trung_04  '), 'TRUNG_04');
  assert.equal(normalizePlayerName('abcdefghijklmnop'), 'ABCDEFGHIJ');
});

test('GameLeaderboard migrates legacy Circuit Bounce local high score and persists new records', () => {
  const storage = createMemoryStorage({ 'circuit-bounce-high-score': '400' });
  let updates = 0;
  const store = new GameLeaderboard(LEADERBOARD_GAMES['circuit-bounce'], () => updates++, storage);

  assert.equal(store.personalBest, 400);
  store.record(700, 'trung');
  assert.equal(store.personalBest, 700);
  assert.equal(store.playerName, 'TRUNG');
  assert.equal(updates, 1);
  assert.deepEqual(JSON.parse(storage.getItem('circuit-bounce-leaderboard')), {
    score: 700,
    name: 'TRUNG',
  });
});

test('LeaderboardManager switches cleanly across Snake, Circuit Bounce, and Neural Invaders', (t) => {
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  const els = attachFakeDOM();
  t.after(() => {
    globalThis.document = prevDoc;
    globalThis.localStorage = prevStorage;
  });

  const mgr = new LeaderboardManager({ autoInit: false });
  mgr.user = { uid: 'u-1' };

  // Populate live Snake data
  Object.assign(mgr.stores.snake, {
    live: true,
    loading: false,
    totalPlays: 34,
    remoteScore: 220,
    userRank: 2,
    scores: [
      { uid: 'u-top', name: 'TOP111', score: 340 },
      { uid: 'u-1', name: 'TRUNG', score: 220 },
    ],
  });
  mgr.stores.snake.record(220, 'TRUNG');

  // Populate live Circuit Bounce data
  Object.assign(mgr.stores['circuit-bounce'], {
    live: true,
    loading: false,
    totalPlays: 5,
    remoteScore: 900,
    userRank: 1,
    scores: [{ uid: 'u-1', name: 'TRUNG', score: 900 }],
  });
  mgr.stores['circuit-bounce'].record(900, 'TRUNG');

  // 1. Default: Snake (always renders fixed 5 rank slots #1..#5)
  mgr.selectGame('snake');
  assert.equal(els['leaderboard-title'].textContent, 'TOP SNAKE KINGS');
  assert.equal(els['leaderboard-status'].textContent, 'LIVE');
  assert.equal(els['total-plays'].textContent, '34');
  assert.equal(els['leaderboard-list'].children.length, 5);
  assert.equal(els['user-status-row'].querySelector('.rank').textContent, '#2');
  assert.equal(els['user-status-row'].querySelector('.name').textContent, 'TRUNG (YOU)');
  assert.equal(els['user-status-row'].querySelector('.score').textContent, '220');

  // 2. Press Down -> Circuit Bounce (also renders fixed 5 rank slots #1..#5)
  mgr.selectGame('circuit-bounce');
  assert.equal(els['leaderboard-title'].textContent, 'CIRCUIT BOUNCE');
  assert.equal(els['leaderboard-status'].textContent, 'LIVE');
  assert.equal(els['total-plays'].textContent, '5');
  assert.equal(els['leaderboard-list'].children.length, 5);
  assert.equal(els['user-status-row'].querySelector('.rank').textContent, '#1');
  assert.equal(els['user-status-row'].querySelector('.score').textContent, '900');

  // 3. Press Down -> Neural Invaders (live playable leaderboard with 5 slots)
  mgr.stores['neural-invaders'].loading = false;
  mgr.selectGame('neural-invaders');
  assert.equal(els['leaderboard-title'].textContent, 'NEURAL INVADERS');
  assert.equal(els['leaderboard-status'].classList.contains('hidden'), false);
  assert.equal(els['leaderboard-plays'].classList.contains('hidden'), false);
  assert.equal(els['leaderboard-list'].children.length, 5);
});

test('LeaderboardManager prompts once when unnamed, then shares nickname across games', (t) => {
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  const els = attachFakeDOM();
  t.after(() => {
    globalThis.document = prevDoc;
    globalThis.localStorage = prevStorage;
  });

  const mgr = new LeaderboardManager({ autoInit: false });
  for (const store of Object.values(mgr.stores)) store.loading = false;

  // Unnamed player finishes Circuit Bounce -> prompts modal immediately
  const firstOutcome = mgr.recordCircuitScore(500);
  assert.equal(firstOutcome, 'prompt');
  assert.equal(els['score-modal'].classList.contains('hidden'), false);
  assert.equal(
    els['leaderboard-submit-description'].textContent,
    'Enter your nickname for Circuit Bounce'
  );

  // Player submits nickname
  els['player-name'].value = 'trung';
  mgr.handleSubmit();
  assert.equal(mgr.playerName, 'TRUNG');
  assert.equal(els['score-modal'].classList.contains('hidden'), true);

  // Later plays Snake -> already knows nickname, saves without opening modal
  const snakeOutcome = mgr.recordGameScore('snake', 120, { deferModal: true });
  assert.equal(snakeOutcome, 'saved');
  assert.equal(mgr.stores.snake.personalBest, 120);
  assert.equal(mgr.stores.snake.playerName, 'TRUNG');
});

test('LeaderboardManager caps rendered rankings at Top 5 and syncs ahead local PB scores', async (t) => {
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage({
    'arcade-player-name': 'TÚ',
    'circuit-bounce-leaderboard': JSON.stringify({ score: 1900, name: 'TÚ' }),
  });
  const els = attachFakeDOM();
  t.after(() => {
    globalThis.document = prevDoc;
    globalThis.localStorage = prevStorage;
  });

  const mgr = new LeaderboardManager({ autoInit: false });
  const cbStore = mgr.stores['circuit-bounce'];
  cbStore.db = {};
  cbStore.uid = 'u-tu';

  let submitted = null;
  cbStore.submit = async (score, name) => {
    submitted = { score, name };
    cbStore.remoteScore = score;
    return true;
  };

  await cbStore.syncLocalIfAhead();
  assert.deepEqual(submitted, { score: 1900, name: 'TÚ' });

  // Verify UI renders at most 5 entries even if more are passed
  Object.assign(cbStore, {
    live: true,
    loading: false,
    userRank: 1,
    scores: [
      { uid: 'u-tu', name: 'TÚ', score: 1900 },
      { uid: 's-1', name: 'KKK', score: 1800 },
      { uid: 's-2', name: 'NOVA', score: 1300 },
      { uid: 's-3', name: 'BAO', score: 900 },
      { uid: 's-4', name: 'MINH', score: 700 },
      { uid: 's-5', name: 'EXTRA', score: 500 },
    ],
  });
  mgr.selectGame('circuit-bounce');
  assert.equal(els['leaderboard-list'].children.length, 5);
  assert.equal(els['user-status-row'].querySelector('.rank').textContent, '#1');
});
