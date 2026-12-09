import { SOUNDS } from '../managers/SoundManager.js';
import { GAME_REGISTRY } from './GameRegistry.js';
import { renderGameMenu } from './GameMenu.js';

/**
 * GameManager — Controls the Arcade state and current game instance.
 * Updates the game and renders it to a single persistent offscreen canvas.
 */
export class GameManager {
  constructor(registry = GAME_REGISTRY) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d');

    this.gameList = registry.filter(({ status }) => status === 'playable');
    this.gameInstances = new Map();
    this.selectedIndex = 0;
    this.menuMoveSound = new Audio(SOUNDS.SFX.ARCADE_MENU_MOVE);
    this.menuMoveSound.volume = 0.35;
    this.isMenuMode = true; // Start in menu mode
    this.currentGame = null;
    this.onUpdateCallback = null;
    this.onGameOver = null; // Exposed for 3D state changes
    this.onGameRestart = null; // Hook to detect when player restarts the game
  }

  get selectedGameId() {
    return this.gameList[this.selectedIndex]?.id;
  }

  /**
   * Start a specific game by ID.
   * @param {string} gameId - ID from the Game Registry.
   */
  loadGame(gameId) {
    const index = this.gameList.findIndex(({ id }) => id === gameId);
    if (index === -1) return false;

    this.currentGame?.stop();
    this.currentGameId = gameId;
    this.selectedIndex = index;
    const game = this.gameList[index].launch(this.canvas, this.gameInstances.get(gameId));
    this.gameInstances.set(gameId, game);
    this.currentGame = game;
    game.onGameOver = () => this.onGameOver?.();
    game.onGameRestart = () => this.onGameRestart?.();
    this.isMenuMode = false;
    this.onGameLoad?.(gameId);
    return true;
  }

  /**
   * Exit current game and return to 3D menu.
   */
  exitGame() {
    if (this.currentGame) {
      this.currentGame.stop();
      this.currentGame = null;
    }
    this.isMenuMode = true;
    
    // Báo tín hiệu ra App.js để Bật lại nhạc nền
    if (this.onGameExit) this.onGameExit();
  }

  /**
   * Main logic update.
   */
  update(dt) {
    if (this.isMenuMode) {
      this.renderMenu();
    } else if (this.currentGame) {
      this.currentGame.update(dt);
      this.currentGame.render();
    }

    if (this.onUpdateCallback) {
      this.onUpdateCallback(this.canvas);
    }
  }

  /**
   * Draw the interactive menu on the 512x512 canvas.
   */
  renderMenu() {
    renderGameMenu(this.ctx, this.canvas, this.gameList, this.selectedIndex);
  }

  /**
   * Dispatch keyboard events.
   */
  handleInput(code) {
    // 🚪 GLOBAL ESC: Return to menu regardless of mode
    if (code === 'Escape') {
      this.exitGame();
      return;
    }

    if (this.isMenuMode) {
      if (code === 'ArrowUp' || code === 'ArrowDown') {
        if (this.gameList.length < 2) return;
        const direction = code === 'ArrowUp' ? -1 : 1;
        this.selectedIndex = (this.selectedIndex + direction + this.gameList.length) % this.gameList.length;
        this.onSelectionChange?.(this.selectedGameId);
        this.menuMoveSound.currentTime = 0;
        this.menuMoveSound.play().catch(() => {});
      } else if (code === 'Space' || code === 'Enter') {
        this.loadGame(this.selectedGameId);
      }
    } else if (this.currentGame) {
      this.currentGame.onKeyDown(code);
    }
  }

  /**
   * Pause or stop any active game session.
   */
  pause() {
    if (this.currentGame) {
      if (typeof this.currentGame.stop === 'function') this.currentGame.stop();
      if (typeof this.currentGame.pause === 'function') this.currentGame.pause();
    }
  }
}
