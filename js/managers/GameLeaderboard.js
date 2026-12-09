import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { isProfane } from '../utils/profanity-filter.js';

export const LEADERBOARD_COLLECTION = 'leaderboards';
export const SCORES_SUBCOLLECTION = 'scores';
export const SHARED_PLAYER_NAME_KEY = 'arcade-player-name';
export const TOP_LEADERBOARD_LIMIT = 5;

export const LEADERBOARD_GAMES = Object.freeze({
  snake: {
    id: 'snake',
    name: 'Snake',
    title: 'TOP SNAKE KINGS',
    submitPrompt: 'Enter your nickname to join the legends',
    localKey: 'arcade-leaderboard-snake',
    playable: true,
  },
  'circuit-bounce': {
    id: 'circuit-bounce',
    name: 'Circuit Bounce',
    title: 'CIRCUIT BOUNCE',
    submitPrompt: 'Enter your nickname for Circuit Bounce',
    localKey: 'circuit-bounce-leaderboard',
    legacyBestKey: 'circuit-bounce-high-score',
    playable: true,
  },
  'neural-invaders': {
    id: 'neural-invaders',
    name: 'Neural Invaders',
    title: 'NEURAL INVADERS',
    submitPrompt: 'Enter your nickname for Neural Invaders',
    localKey: 'neural-invaders-leaderboard',
    legacyBestKey: 'neural-invaders-high-score',
    playable: true,
  },
});

export function normalizePlayerName(rawName) {
  return String(rawName ?? '')
    .trim()
    .toUpperCase()
    .slice(0, 10);
}

/**
 * Per-game leaderboard store backed by:
 *   leaderboards/{gameId}              -> { gameId, title, totalPlays, updatedAt }
 *   leaderboards/{gameId}/scores/{uid} -> { uid, name, score, timestamp }
 * With graceful localStorage fallback when offline or unauthenticated.
 */
export class GameLeaderboard {
  constructor(
    gameConfig,
    onUpdate = () => {},
    storage = globalThis.localStorage,
    getFallbackName = () => ''
  ) {
    this.config = gameConfig;
    this.gameId = gameConfig.id;
    this.onUpdate = onUpdate;
    this.storage = storage;
    this.getFallbackName = getFallbackName;

    this.local = { score: 0, name: '' };
    this.scores = [];
    this.totalPlays = null;
    this.remoteScore = 0;
    this.userRank = '--';
    this.live = false;
    this.loading = Boolean(gameConfig.playable);
    this.publishFailed = false;
    this._syncingLocal = false;

    this._loadLocal();
  }

  _loadLocal() {
    if (!this.config.playable || !this.storage) return;
    try {
      const saved = JSON.parse(this.storage.getItem(this.config.localKey) ?? 'null');
      if (Number.isFinite(saved?.score) && saved.score > 0) {
        this.local = {
          score: Math.trunc(saved.score),
          name: normalizePlayerName(saved.name),
        };
      }
      if (this.config.legacyBestKey) {
        const legacyBest = Number(this.storage.getItem(this.config.legacyBestKey));
        if (Number.isFinite(legacyBest) && legacyBest > 0) {
          this.local.score = Math.max(this.local.score, Math.trunc(legacyBest));
        }
      }
    } catch {
      // Keep in-memory state when browser storage is restricted.
    }
  }

  get personalBest() {
    return Math.max(this.local.score, this.remoteScore);
  }

  get playerName() {
    return this.local.name || this.personalEntry?.name || '';
  }

  get personalEntry() {
    if (!this.uid) return undefined;
    return this.scores.find((entry) => entry.uid === this.uid);
  }

  disconnect() {
    this.unsubscribeScores?.();
    this.unsubscribeScores = null;
    this.unsubscribeMeta?.();
    this.unsubscribeMeta = null;
  }

  connect(db, uid) {
    this.disconnect();
    this.db = db;
    this.uid = uid;
    this.live = false;
    this.publishFailed = false;

    if (!this.config.playable || !db || !uid) {
      this.loading = false;
      this.onUpdate();
      return;
    }

    this.loading = true;
    this.onUpdate();

    const scoresRef = collection(db, LEADERBOARD_COLLECTION, this.gameId, SCORES_SUBCOLLECTION);
    const topQuery = query(scoresRef, orderBy('score', 'desc'), limit(TOP_LEADERBOARD_LIMIT));

    this.unsubscribeScores = onSnapshot(
      topQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        this.scores = snapshot.docs.map((entry) => ({
          uid: entry.id,
          ...entry.data(),
        }));
        if (!snapshot.metadata.fromCache) {
          this.live = true;
        }
        this.loading = false;

        const ownIndex = this.scores.findIndex((entry) => entry.uid === uid);
        if (ownIndex !== -1) {
          const own = this.scores[ownIndex];
          const remoteScore = Number.isFinite(own.score) ? Math.trunc(own.score) : 0;
          if (remoteScore > 0) {
            this.remoteScore = Math.max(this.remoteScore, remoteScore);
            this._persistLocal(
              Math.max(this.local.score, remoteScore),
              normalizePlayerName(own.name) || this.local.name
            );
          }
          if (!snapshot.metadata.fromCache) {
            this.userRank = ownIndex + 1;
          }
        }
        this.onUpdate();
      },
      (err) => {
        console.warn(`[Leaderboard:${this.gameId}] Scores listener fallback to local:`, err?.message || err);
        this.live = false;
        this.loading = false;
        this.onUpdate();
      }
    );

    const gameDocRef = doc(db, LEADERBOARD_COLLECTION, this.gameId);
    this.unsubscribeMeta = onSnapshot(
      gameDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const plays = snapshot.data().totalPlays;
          this.totalPlays = Number.isFinite(plays) ? plays : 0;
          this.onUpdate();
        } else if (this.totalPlays === null) {
          this.totalPlays = 0;
          this.onUpdate();
        }
      },
      () => {
        // Metadata counter is optional; keep existing UI state on error.
      }
    );

    void this.fetchUserScore();
  }

  _persistLocal(score, name = this.local.name) {
    const nextScore = Number.isFinite(score) && score > 0 ? Math.max(this.local.score, Math.trunc(score)) : this.local.score;
    const nextName = normalizePlayerName(name) || this.local.name;
    this.local = { score: nextScore, name: nextName };
    if (!this.config.playable || !this.storage) return;
    try {
      this.storage.setItem(this.config.localKey, JSON.stringify(this.local));
    } catch {
      // Keep local best in memory if storage quota/privacy blocks writes.
    }
  }

  record(score, name = this.local.name) {
    if (!Number.isFinite(score) || score <= 0) return;
    this._persistLocal(score, name);
    this.onUpdate();
  }

  async fetchUserScore() {
    if (!this.config.playable || !this.db || !this.uid) return;
    const { db, uid } = this;

    try {
      const scoreRef = doc(db, LEADERBOARD_COLLECTION, this.gameId, SCORES_SUBCOLLECTION, uid);
      const userSnap = await getDoc(scoreRef);
      if (this.uid !== uid) return;

      if (userSnap.exists()) {
        const data = userSnap.data();
        const score = Number.isFinite(data?.score) ? Math.trunc(data.score) : 0;
        const name = normalizePlayerName(data?.name);

        if (score > 0) {
          this.remoteScore = Math.max(this.remoteScore, score);
          this._persistLocal(score, name);
        }
      }

      // Auto-sync any higher local personal best (e.g. recorded while offline or before rules deploy)
      const candidateName = normalizePlayerName(this.local.name || this.getFallbackName?.());
      if (
        !this._syncingLocal &&
        this.local.score > this.remoteScore &&
        candidateName.length >= 2 &&
        !isProfane(candidateName)
      ) {
        this._syncingLocal = true;
        try {
          await this.submit(this.local.score, candidateName);
          return;
        } finally {
          this._syncingLocal = false;
        }
      }

      if (this.remoteScore > 0) {
        const scoresRef = collection(db, LEADERBOARD_COLLECTION, this.gameId, SCORES_SUBCOLLECTION);
        const higherQuery = query(scoresRef, where('score', '>', this.remoteScore));
        const countSnap = await getCountFromServer(higherQuery);
        if (this.uid === uid) {
          this.userRank = countSnap.data().count + 1;
        }
      }
      this.onUpdate();
    } catch (err) {
      console.warn(`[Leaderboard:${this.gameId}] Could not fetch personal rank:`, err?.message || err);
    }
  }

  async syncLocalIfAhead(fallbackName = '') {
    if (!this.config.playable || !this.db || !this.uid || this._syncingLocal) return false;
    const candidateName = normalizePlayerName(
      this.local.name || fallbackName || this.getFallbackName?.()
    );
    if (
      this.local.score <= this.remoteScore ||
      candidateName.length < 2 ||
      isProfane(candidateName)
    ) {
      return false;
    }
    this._syncingLocal = true;
    try {
      return await this.submit(this.local.score, candidateName);
    } finally {
      this._syncingLocal = false;
    }
  }

  async submit(score, name) {
    const cleanScore = Number.isFinite(score) ? Math.trunc(score) : 0;
    const cleanName = normalizePlayerName(name);
    if (!this.config.playable || cleanScore <= 0 || cleanName.length < 2) return false;

    this.record(cleanScore, cleanName);
    if (!this.db || !this.uid) return false;

    const { db, uid } = this;
    const bestScore = Math.max(this.local.score, cleanScore);
    const entryRef = doc(db, LEADERBOARD_COLLECTION, this.gameId, SCORES_SUBCOLLECTION, uid);

    try {
      let isNewPlayer = false;
      await runTransaction(db, async (transaction) => {
        const previous = await transaction.get(entryRef);
        isNewPlayer = !previous.exists();
        const previousScore = previous.exists() ? (previous.data().score || 0) : 0;
        if (previous.exists() && previousScore >= bestScore) return;
        transaction.set(entryRef, {
          uid,
          name: cleanName,
          score: bestScore,
          timestamp: serverTimestamp(),
        });
      });

      if (this.uid === uid) {
        this.remoteScore = Math.max(this.remoteScore, bestScore);
        this.publishFailed = false;
        this.live = true;
      }
      if (isNewPlayer) {
        await this.incrementPlayCount();
      }
      await this.fetchUserScore();
      this.onUpdate();
      return true;
    } catch (err) {
      console.warn(`[Leaderboard:${this.gameId}] Score publish failed:`, err?.message || err);
      if (this.uid === uid) {
        this.publishFailed = true;
      }
      this.onUpdate();
      return false;
    }
  }

  async incrementPlayCount() {
    if (!this.config.playable || !this.db || !this.uid || this._playerCountedForUid === this.uid) return;
    this._playerCountedForUid = this.uid;

    const gameDocRef = doc(this.db, LEADERBOARD_COLLECTION, this.gameId);
    const globalStatsRef = doc(this.db, 'metadata', 'global_stats');
    try {
      await Promise.all([
        setDoc(
          gameDocRef,
          {
            gameId: this.gameId,
            totalPlays: increment(1),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
        setDoc(
          globalStatsRef,
          {
            totalPlays: increment(1),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
      ]);
    } catch (err) {
      this._playerCountedForUid = null;
      console.warn(`[Leaderboard:${this.gameId}] Increment player count failed:`, err?.message || err);
    }
  }
}
