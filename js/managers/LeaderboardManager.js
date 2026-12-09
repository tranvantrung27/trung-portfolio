import { arcadeText } from '../config/arcade-language.js';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, onSnapshot } from 'firebase/firestore';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { isProfane } from '../utils/profanity-filter.js';
import {
  GameLeaderboard,
  LEADERBOARD_GAMES,
  SHARED_PLAYER_NAME_KEY,
  TOP_LEADERBOARD_LIMIT,
  normalizePlayerName,
} from './GameLeaderboard.js';

/**
 * LeaderboardManager - Coordinates multi-game leaderboards under:
 *   leaderboards/{gameId}              (metadata & totalPlays)
 *   leaderboards/{gameId}/scores/{uid} (per-player personal bests)
 */
export class LeaderboardManager {
  constructor({ autoInit = typeof document !== 'undefined' } = {}) {
    this.firebaseConfig = {
      apiKey: import.meta.env?.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env?.VITE_FIREBASE_APP_ID,
      measurementId: import.meta.env?.VITE_FIREBASE_MEASUREMENT_ID,
    };

    this.firebaseDisabled = false;
    this.selectedGame = 'snake';
    this.user = null;
    this.globalTotalPlays = null;
    this.pendingScore = 0;
    this.pendingGame = null;
    this.sharedPlayerName = this._loadSharedPlayerName();

    this.stores = Object.fromEntries(
      Object.entries(LEADERBOARD_GAMES).map(([gameId, config]) => [
        gameId,
        new GameLeaderboard(
          config,
          () => {
            this._syncSharedNameFromStores();
            if (this.selectedGame === gameId) this.render();
          },
          globalThis.localStorage,
          () => this.playerName || ''
        ),
      ])
    );

    this._syncSharedNameFromStores();
    this.ui = this._bindUI();

    if (!autoInit) return;

    try {
      if (!this.firebaseConfig.apiKey) {
        throw new Error('Missing Firebase API Key. Leaderboard running in local mode.');
      }
      this.app = initializeApp(this.firebaseConfig);
      this.db = getFirestore(this.app);
      this.auth = getAuth(this.app);
    } catch (err) {
      console.warn('[Leaderboard] Initialization fallback to local mode:', err.message);
      this.firebaseDisabled = true;
      for (const store of Object.values(this.stores)) {
        store.loading = false;
      }
    }

    if (!this.firebaseDisabled) {
      this.setupAuth();
    }
    this.setupModal();
    this.render();
  }

  _bindUI() {
    if (typeof document === 'undefined') return {};
    return {
      panel: document.getElementById('arcade-leaderboard'),
      title: document.getElementById('leaderboard-title'),
      status: document.getElementById('leaderboard-status'),
      plays: document.getElementById('leaderboard-plays'),
      list: document.getElementById('leaderboard-list'),
      totalPlays: document.getElementById('total-plays'),
      userRow: document.getElementById('user-status-row'),
      modal: document.getElementById('score-modal'),
      nameInput: document.getElementById('player-name'),
      description: document.getElementById('leaderboard-submit-description'),
      submitBtn: document.getElementById('btn-submit-score'),
      skipBtn: document.getElementById('btn-skip-score'),
      warning: document.getElementById('profanity-warning'),
    };
  }

  _loadSharedPlayerName() {
    try {
      return normalizePlayerName(globalThis.localStorage?.getItem(SHARED_PLAYER_NAME_KEY));
    } catch {
      return '';
    }
  }

  _setSharedPlayerName(name) {
    const clean = normalizePlayerName(name);
    if (!clean) return;
    this.sharedPlayerName = clean;
    try {
      globalThis.localStorage?.setItem(SHARED_PLAYER_NAME_KEY, clean);
    } catch {
      // Ignore restricted storage errors.
    }
  }

  _syncSharedNameFromStores() {
    if (this.sharedPlayerName) return;
    for (const store of Object.values(this.stores)) {
      if (store.playerName) {
        this._setSharedPlayerName(store.playerName);
        break;
      }
    }
  }

  get playerName() {
    if (this.sharedPlayerName) return this.sharedPlayerName;
    for (const store of Object.values(this.stores)) {
      if (store.playerName) return store.playerName;
    }
    return null;
  }

  setupAuth() {
    if (!this.auth) return;
    onAuthStateChanged(this.auth, (user) => {
      this.user = user;
      if (user) {
        for (const store of Object.values(this.stores)) {
          store.connect(this.db, user.uid);
        }
        this._listenGlobalStats();
      } else {
        signInAnonymously(this.auth).catch((err) => {
          console.error('[Leaderboard] Anonymous auth failed:', err);
          for (const store of Object.values(this.stores)) {
            store.connect(null, null);
          }
          this.render();
        });
      }
    });
  }

  _listenGlobalStats() {
    if (!this.db || this._unsubscribeGlobalStats) return;
    const statsDoc = doc(this.db, 'metadata', 'global_stats');
    this._unsubscribeGlobalStats = onSnapshot(
      statsDoc,
      (snapshot) => {
        if (snapshot.exists()) {
          this.globalTotalPlays = snapshot.data().totalPlays || 0;
        }
      },
      () => {}
    );
  }

  setupModal() {
    this.ui.submitBtn?.addEventListener('click', () => this.handleSubmit());
    this.ui.skipBtn?.addEventListener('click', () => this.hideModal());
    this.ui.modal?.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        this.hideModal();
      }
    });

    this.ui.nameInput?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        this.handleSubmit();
      }
    });
  }

  /**
   * Player count now increments automatically inside GameLeaderboard.submit()
   * only when a unique UID records their first score in a game.
   */
  recordGamePlay() {}

  /**
   * Unified score handler for all arcade games.
   * @returns {'saved' | 'prompt' | 'recorded' | 'ignored'}
   */
  recordGameScore(gameId, score, { deferModal = false } = {}) {
    const store = this.stores[gameId];
    if (!store?.config.playable || !Number.isFinite(score) || score <= 0) {
      return 'ignored';
    }

    const cleanScore = Math.trunc(score);
    const knownName = store.playerName || this.playerName;
    const previousBest = store.personalBest;

    if (knownName) {
      this._setSharedPlayerName(knownName);
      if (cleanScore > store.local.score) {
        store.record(cleanScore, knownName);
      }
      if (cleanScore > store.remoteScore) {
        void store.submit(cleanScore, knownName);
      }
      return 'saved';
    }

    const shouldPrompt = cleanScore >= previousBest;
    store.record(cleanScore);
    if (shouldPrompt) {
      this.pendingScore = cleanScore;
      this.pendingGame = gameId;
      if (!deferModal) {
        this.showSubmitModal(cleanScore, gameId);
      }
      return 'prompt';
    }
    return 'recorded';
  }

  recordCircuitScore(score) {
    return this.recordGameScore('circuit-bounce', score);
  }

  async saveScoreSilently(score, gameId = 'snake') {
    const store = this.stores[gameId];
    const name = store?.playerName || this.playerName;
    if (!store || !name || !Number.isFinite(score) || score <= 0) return;
    await store.submit(score, name);
  }

  async handleNewScore(score, gameId = 'snake') {
    this.recordGameScore(gameId, score);
  }

  showSubmitModal(score, game = 'snake') {
    if (score !== undefined) {
      this.pendingScore = Math.trunc(score);
    }
    this.pendingGame = game;

    const store = this.stores[game] ?? this.stores.snake;
    if (this.ui.description) {
      this.ui.description.textContent =
        arcadeText(store.config.submitPrompt || 'Enter your nickname to save your score',
          `Nhập biệt danh để lưu điểm ${store.config.name}.`);
    }
    if (this.ui.warning) {
      this.ui.warning.classList.add('hidden');
    }
    if (this.ui.nameInput && this.playerName && !this.ui.nameInput.value) {
      this.ui.nameInput.value = this.playerName;
    }

    if (typeof document !== 'undefined') {
      const gameOverOverlay = document.getElementById('jumpscare-overlay');
      if (game === 'snake' && gameOverOverlay) {
        gameOverOverlay.style.display = 'none';
      }
    }

    this.ui.modal?.classList.remove('hidden');
    this.ui.nameInput?.focus();
  }

  hideModal() {
    this.ui.modal?.classList.add('hidden');
    const game = this.pendingGame;
    this.pendingGame = null;
    if (game && game !== 'snake') return;

    if (typeof document !== 'undefined') {
      const gameOverOverlay = document.getElementById('jumpscare-overlay');
      if (gameOverOverlay) {
        gameOverOverlay.style.opacity = '0';
        setTimeout(() => gameOverOverlay.remove(), 400);
      }
    }

    if (typeof window !== 'undefined' && window.portfolioApp?.arcade) {
      window.portfolioApp.arcade.resetJumpScare();
    }
  }

  async handleSubmit() {
    const name = normalizePlayerName(this.ui.nameInput?.value);
    if (name.length < 2) return;

    if (isProfane(name)) {
      this.ui.warning?.classList.remove('hidden');
      return;
    }

    this.ui.warning?.classList.add('hidden');
    this._setSharedPlayerName(name);

    const targetGame = this.pendingGame || this.selectedGame || 'snake';
    const score = this.pendingScore;
    this.hideModal();

    const store = this.stores[targetGame];
    if (store) {
      await store.submit(score, name);
    }

    // Sync any pending offline/local personal bests in other games under the same nickname
    for (const [gameId, otherStore] of Object.entries(this.stores)) {
      if (gameId !== targetGame) {
        void otherStore.syncLocalIfAhead(name);
      }
    }
  }

  selectGame(gameId) {
    this.selectedGame = this.stores[gameId] ? gameId : 'snake';
    this.render();
  }

  render() {
    if (!this.ui.list) return;

    const store = this.stores[this.selectedGame] ?? this.stores.snake;
    const { config } = store;
    const isPlayable = Boolean(config.playable);
    const isLive = isPlayable && !this.firebaseDisabled && store.live;

    if (this.ui.panel) {
      this.ui.panel.dataset.game = store.gameId;
    }

    const { title } = config;
    if (this.ui.title) {
      this.ui.title.textContent = title;
      this.ui.title.dataset.text = title;
    }
    this.ui.list.setAttribute('aria-label', arcadeText(`${title} rankings`, `Bảng điểm ${title}`));

    if (this.ui.status) {
      this.ui.status.classList.toggle('hidden', !isPlayable);
      this.ui.status.textContent = isLive ? arcadeText('LIVE', 'TRỰC TIẾP') : arcadeText('LOCAL', 'MÁY NÀY');
      this.ui.status.dataset.mode = isLive ? 'live' : 'local';
    }

    if (this.ui.plays && this.ui.totalPlays) {
      this.ui.plays.classList.toggle('hidden', !isPlayable);
      if (isPlayable) {
        const plays = store.totalPlays;
        this.ui.totalPlays.textContent = plays !== null ? String(plays) : '...';
      }
    }

    const fallbackLocalScores =
      store.local.score > 0
        ? [
            {
              uid: this.user?.uid || 'local',
              name: store.playerName || this.playerName || arcadeText('YOU', 'BẠN'),
              score: store.local.score,
            },
          ]
        : [];
    const scores = !isPlayable
      ? []
      : (isLive ? store.scores : fallbackLocalScores).slice(0, TOP_LEADERBOARD_LIMIT);

    if (!isPlayable) {
      const message = document.createElement('div');
      message.className = 'loading-leaderboard';
      message.textContent = arcadeText('Coming soon', 'Sắp ra mắt');
      this.ui.list.replaceChildren(message);
    } else if (!scores.length && store.loading && !this.firebaseDisabled) {
      const message = document.createElement('div');
      message.className = 'loading-leaderboard';
      message.textContent = arcadeText('Loading rankings...', 'Đang tải bảng xếp hạng…');
      this.ui.list.replaceChildren(message);
    } else {
      const slots = Array.from({ length: TOP_LEADERBOARD_LIMIT }, (_, index) => scores[index] ?? null);
      this.ui.list.replaceChildren(
        ...slots.map((score, index) => {
          const entry = document.createElement('div');
          entry.className = 'leaderboard-entry';
          if (!score) {
            entry.classList.add('is-empty');
          } else if (
            (this.user && score.uid === this.user.uid) ||
            (!isLive && score.uid === 'local')
          ) {
            entry.classList.add('active');
          }
          for (const [className, text] of [
            ['rank', `#${index + 1}`],
            ['name', score ? score.name || arcadeText('PLAYER', 'NGƯỜI CHƠI') : '---'],
            ['score', score ? String(score.score ?? 0) : '--'],
          ]) {
            const value = document.createElement('span');
            value.className = className;
            value.textContent = text;
            entry.append(value);
          }
          return entry;
        })
      );
    }

    this.updateUserRow(store, isLive);
  }

  updateUserRow(
    store = this.stores[this.selectedGame] ?? this.stores.snake,
    isLive = !this.firebaseDisabled && store.live
  ) {
    if (!this.ui.userRow) return;

    if (!store.config.playable || store.personalBest <= 0) {
      this.ui.userRow.classList.add('hidden');
      return;
    }

    const baseName = store.playerName || this.playerName;
    const rankEl = this.ui.userRow.querySelector('.rank');
    const nameEl = this.ui.userRow.querySelector('.name');
    const scoreEl = this.ui.userRow.querySelector('.score');

    if (isLive && store.remoteScore > 0) {
      if (rankEl) rankEl.textContent = `#${store.userRank}`;
      if (nameEl) nameEl.textContent = baseName ? `${baseName} (${arcadeText('YOU', 'BẠN')})` : arcadeText('YOU', 'BẠN');
      if (scoreEl) scoreEl.textContent = String(store.remoteScore);
    } else {
      if (rankEl) rankEl.textContent = arcadeText('PB', 'KỶ LỤC');
      if (nameEl) {
        nameEl.textContent = store.publishFailed
          ? `${baseName || arcadeText('YOU', 'BẠN')} · ${arcadeText('LOCAL', 'MÁY NÀY')}`
          : baseName
            ? `${baseName} (${arcadeText('YOU', 'BẠN')})`
            : arcadeText('YOU', 'BẠN');
      }
      if (scoreEl) scoreEl.textContent = String(store.local.score);
    }

    this.ui.userRow.classList.remove('hidden');
  }

  setVisible(visible) {
    if (!this.ui.panel) return;
    this.ui.panel.classList.toggle('visible', Boolean(visible));
  }
}

export const leaderboardMgr = new LeaderboardManager();
