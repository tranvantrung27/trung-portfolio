import { arcadeText } from './config/arcade-language.js';
import * as THREE from 'three';
import { SceneManager } from './core/Engine.js';
import { MODELS } from './config/models.js';
import { Robot } from './entities/Robot.js';
import { Mosquito } from './entities/Mosquito.js';
import { Gun } from './entities/Gun.js';
import { Arcade } from './entities/Arcade.js';
import { ScrollManager } from './managers/ScrollManager.js';
import { UIManager } from './ui/Navbar.js';
import { renderContent } from './ui/ContentRenderer.js';
import { initSiteLanguage } from './config/site-language.js';
import { portfolioStrings } from './config/portfolio-translations.js';
import { RobotChat } from './ui/RobotChat.js';
import { leaderboardMgr } from './managers/LeaderboardManager.js';
import { GameManager } from './games/GameManager.js';
import { config } from './utils/utils.js';
import { gsap } from 'gsap';
import { VisionManager } from './managers/VisionManager.js';
import { GestureSphere } from './entities/GestureSphere.js';
import { DoraemonDoor } from './entities/DoraemonDoor.js';

// New specialized managers
import { InteractionManager } from './managers/InteractionManager.js';
import { ViewManager } from './managers/ViewManager.js';

/**
 * MASTER APP CLASS
 * Orchestrates the entire 3D Portfolio ecosystem.
 * Following Big Project Standards: Separation of concerns, lifecycle management.
 */
export default class App {
  constructor() {
    this.canvas = document.querySelector('#bg');
    this.clock = new THREE.Clock();

    // Systems
    this.sceneManager = null;
    this.fgManager = null; // Foreground Manager for AI Sphere
    this.gameManager = null;
    this.scrollManager = null;
    this.uiManager = null;
    this.robotChat = null;

    // Specialized Managers
    this.viewManager = new ViewManager(this);
    this.interactionManager = new InteractionManager(this);

    // Entities
    this.robot = null;
    this.gun = null;
    this.mosquito = null;
    this.arcade = null;
    this.doraemonDoor = null;
    this.doorIsReady = false;

    // State
    this.isGameActive = false;
    this.arcadeIsOpen = false;
    this.isArcadeGameRunning = true;
    this.arcadeHovered = false;
    this.isGameOverProcessed = false;
    this.isGoHomeActive = false;
    this.scoreModalTimeout = null;

    // AI Interaction Systems
    this.visionManager = null;
    this.gestureSphere = null;
    this.isAIActive = false;
    this.isRunning = false;

    // EXPOSE FOR GLOBAL CLEANUP (Leaderboard resets)
    window.portfolioApp = this;
  }

  /**
   * Initialize all masters and start the loop
   */
  async init() {
    initSiteLanguage(portfolioStrings, (language, translate) => {
      renderContent(language, translate);
      leaderboardMgr.render();
    });
    this.uiManager = new UIManager();

    this.sceneManager = new SceneManager(this.canvas);
    this.gameManager = new GameManager();

    // Link gameManager to Arcade texture updates
    this.gameManager.onUpdateCallback = (canvas) => {
      if (this.arcade) this.arcade.updateGameTexture(canvas);
    };

    this.gameManager.onGameOver = () => {
      const finalScore = this.gameManager.currentGame?.score;
      const activeGameId = this.gameManager.currentGameId;
      if (activeGameId && activeGameId !== 'snake') {
        leaderboardMgr.recordGameScore(activeGameId, finalScore);
        return;
      }
      if (activeGameId !== 'snake') return;
      if (this.isGameOverProcessed) return;
      this.isGameOverProcessed = true;

      const scoreAction = leaderboardMgr.recordGameScore('snake', finalScore, { deferModal: true });

      if (this.arcade && this.arcadeIsOpen) {
        this.arcade.triggerJumpScare(this.sceneManager.cameraCtrl);

        if (!document.getElementById('jumpscare-overlay')) {
          const overlay = document.createElement('div');
          overlay.id = 'jumpscare-overlay';
          overlay.style.position = 'fixed';
          overlay.style.top = '0';
          overlay.style.left = '0';
          overlay.style.width = '100vw';
          overlay.style.height = '100vh';
          overlay.style.display = 'flex';
          overlay.style.flexDirection = 'column';
          overlay.style.justifyContent = 'center';
          overlay.style.alignItems = 'center';
          overlay.style.pointerEvents = 'none';
          overlay.style.zIndex = '99999';

          overlay.innerHTML = `
            <style>
              @keyframes blink { 0% { opacity: 1; } 50% { opacity: 0; } 100% { opacity: 1; } }
            </style>
            <h1 style="color: #ff3333; font-family: 'Courier New', monospace; font-size: 80px; text-shadow: 0 0 20px #ff3333, 0 0 40px #ff0000; margin: 0;">GAME OVER</h1>
            <p style="color: white; font-family: 'Courier New', monospace; font-size: 30px; animation: blink 1.5s infinite; text-shadow: 0 0 10px white; margin-top: 20px;">${arcadeText('PRESS SPACE TO RESTART', 'SPACE CHƠI LẠI')}</p>
          `;
          document.body.appendChild(overlay);
        }

        if (scoreAction === 'prompt') {
          this.scoreModalTimeout = setTimeout(() => {
            if (this.arcadeIsOpen) {
              leaderboardMgr.showSubmitModal(finalScore, 'snake');
            }
          }, 2500);
        }
      }
    };

    this.gameManager.onGameRestart = () => {
      if (this.gameManager.currentGameId !== 'snake') return;
      this.isGameOverProcessed = false;

      if (this.scoreModalTimeout) {
        clearTimeout(this.scoreModalTimeout);
        this.scoreModalTimeout = null;
      }

      leaderboardMgr.hideModal();

      if (this.arcade) {
        this.arcade.resetJumpScare();
      }
      const overlay = document.getElementById('jumpscare-overlay');
      if (overlay) overlay.remove();
    };

    this.gameManager.onSelectionChange = (gameId) => leaderboardMgr.selectGame(gameId);

    this.gameManager.onGameLoad = (gameId) => {
      if (this.viewManager.arcadeMenuAudio) this.viewManager.arcadeMenuAudio.pause();
      leaderboardMgr.selectGame(gameId);
    };

    this.gameManager.onGameExit = () => {
      if (this.gameManager.currentGameId === 'snake' && this.isGameOverProcessed) {
        this.gameManager.onGameRestart();
      }
      leaderboardMgr.selectGame(this.gameManager.selectedGameId);
      if (this.viewManager.arcadeMenuAudio && this.arcadeIsOpen) {
        this.viewManager.arcadeMenuAudio.currentTime = 0;
        this.viewManager.arcadeMenuAudio.play().catch(e => console.warn(e));
      }
    };

    this.setupEntities();
    this.setupEvents();
    this.loadAssets();
  }

  // --- LIFECYCLE ---
  
  destroy() {
    this.isRunning = false;
    console.log('[App] Destroying Main App Instance...');
    
    // Remove Global Listeners
    window.removeEventListener('resize', this._boundResize);
    window.removeEventListener('pointermove', this._boundPointerMove);
    window.removeEventListener('pointerdown', this._boundPointerDown);
    window.removeEventListener('keydown', this._boundKeyDown);
    window.removeEventListener('keyup', this._boundKeyUp);
    window.removeEventListener('blur', this._boundBlur);

    // Stop Sub-systems
    if (this.visionManager) this.visionManager.stop();
    if (this.gameManager && typeof this.gameManager.pause === 'function') {
        this.gameManager.pause();
    }
    
    // Dispose resources
    if (this.sceneManager) this.sceneManager.dispose();
  }

  // --- MODULAR INITIALIZATION ---

  setupEntities() {
    const scene = this.sceneManager.scene;
    const renderer = this.sceneManager.renderer;
    const cam = this.sceneManager.cameraCtrl.camera;

    // Background Layer
    this.robot = new Robot(scene);
    this.gun = new Gun(renderer, cam);
    this.mosquito = new Mosquito(scene, cam);
    this.arcade = new Arcade(scene);
    this.doraemonDoor = new DoraemonDoor(scene);
    window.arcade = this.arcade;

    // Foreground Layer (AI Interaction) - Modular isolation
    this.initForeground();
  }

  initForeground() {
    const fgCanvas = document.querySelector('#fg-canvas');
    if (fgCanvas) {
      // Foregrounds now uses 2D for the user's specific beads logic
      this.gestureSphere = new GestureSphere(fgCanvas);
      this.visionManager = new VisionManager();
    }
  }

  loadAssets() {
    // Safety Timeout: Force hide loader after 10s if assets hang
    const safetyTimeout = setTimeout(() => {
      console.warn('[App] Loading safety timeout reached. Forcing UI...');
      this.hideLoader();
    }, 5000);

    // REMOVED: this.doraemonDoor.load(MODELS.DECORATION.DORAEMON_DOOR);

    this.robot.load(MODELS.CHARACTERS.ROBOT, () => {
      clearTimeout(safetyTimeout);
      this.arcade.load(MODELS.CHARACTERS.ARCADE, () => this.syncArcadeRoute());

      this.scrollManager = new ScrollManager(
        this.robot, this.gun, this.mosquito, this.arcade,
        () => this.isGameActive,
        this
      );

      this.robotChat = new RobotChat(this.robot);

      this.startLoop();
      this.hideLoader();
    });
  }

  setupEvents() {
    this._boundResize = () => {
      this.sceneManager.onResize();
      if (this.fgManager) this.fgManager.onResize();
      this.handleResponsiveLayout();
    };
    this._boundPointerMove = (e) => this.interactionManager.handlePointerMove(e);
    this._boundPointerDown = (e) => this.interactionManager.handlePointerDown(e);
    this._boundKeyDown = (e) => this.interactionManager.handleKeyDown(e);
    this._boundKeyUp = (e) => this.gameManager.currentGame?.onKeyUp?.(e.code);
    this._boundBlur = () => this.gameManager.currentGame?.releaseControls?.();
    this._boundPopState = () => this.handlePopState();

    window.addEventListener('resize', this._boundResize);
    window.addEventListener('pointermove', this._boundPointerMove);
    window.addEventListener('pointerdown', this._boundPointerDown);
    window.addEventListener('keydown', this._boundKeyDown);
    window.addEventListener('keyup', this._boundKeyUp);
    window.addEventListener('blur', this._boundBlur);
    window.addEventListener('popstate', this._boundPopState);

    document.getElementById('arcade-close')?.addEventListener('click', () => this.closeArcade());

    document.getElementById('btn-toggle-ai')?.addEventListener('click', () => this.toggleAI());

    document.getElementById('btn-go-home')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.toggleGoHomeView(true);
    });

    // Initial call
    this.handleResponsiveLayout();
  }

  handleResponsiveLayout() {
    if (!this.robot || !this.arcade) return;

    const width = window.innerWidth;

    // Desktop/Laptop responsiveness only (ignore < 768 as requested)
    if (width < 768) return;

    // We calculate a factor relative to a "standard" large display (1600px)
    // As width decreases, we pull objects inward (reducing X values)
    const factor = Math.min(1, width / 1600);

    if (this.robot.handleResponsiveLayout) {
      this.robot.handleResponsiveLayout(factor);
    }

    if (this.arcade.handleResponsiveLayout) {
      this.arcade.handleResponsiveLayout(factor);
    }
  }

  // Returns world position (THREE.Vector3) for a DOM element at Z=0
  getDOMWorldPosition(element) {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    const x = ((rect.left + rect.right) / 2 / window.innerWidth) * 2 - 1;
    const y = -((rect.top + rect.bottom) / 2 / window.innerHeight) * 2 + 1;

    // Use the FOREGROUND camera for projection as it's the one rendering the sphere
    const cam = this.fgManager ? this.fgManager.cameraCtrl.camera : this.sceneManager.cameraCtrl.camera;
    const vector = new THREE.Vector3(x, y, 0.5);
    vector.unproject(cam);
    const dir = vector.sub(cam.position).normalize();
    // Distance multiplier slightly closer than the robot's Z plane
    const distance = (Math.abs(cam.position.z) - 0.2) / Math.abs(dir.z);
    return cam.position.clone().add(dir.multiplyScalar(distance));
  }

  async toggleAI() {
    const btn = document.getElementById('btn-toggle-ai');
    const pill = document.getElementById('ai-status-pill');
    const statusText = document.getElementById('ai-status-text');
    const webcam = document.getElementById('ai-webcam');
    const handcv = document.getElementById('handcv');
    const wrap = document.getElementById('cam-wrap');
    const hint = document.getElementById('ai-hint');

    if (!this.isAIActive) {
      try {
        btn.classList.add('active');
        btn.querySelector('.ai-btn-text').textContent = 'INITIALIZING...';

        await this.visionManager.init(webcam, handcv);
        await this.visionManager.start();

        this.isAIActive = true;
        btn.querySelector('.ai-btn-text').textContent = 'STOP';
        pill.classList.remove('hidden');
        wrap.classList.remove('hidden');
        hint.classList.remove('hidden');

        this.visionManager.onGestureUpdate = (gesture) => {
          if (gesture === 'NONE') {
            statusText.textContent = '👋 Đưa tay vào camera';
          } else {
            statusText.textContent = gesture === 'PALM' ? '🖐 Xòe tay — Bung ra!' : '✊ Nắm tay — Tụ lại!';
          }

          if (this.gestureSphere) {
            this.gestureSphere.setExplode(gesture === 'PALM');
            this.gestureSphere.setHandState(
              this.visionManager.handDetected,
              this.visionManager.handX,
              this.visionManager.handY
            );
          }
        };
      } catch (err) {
        console.error('Failed to start AI:', err);
        btn.classList.remove('active');
        btn.querySelector('.ai-btn-text').textContent = 'AI FAILED';
      }
    } else {
      this.isAIActive = false;
      this.visionManager.stop();
      btn.classList.remove('active');
      btn.querySelector('.ai-btn-text').textContent = 'KINETIC SYNC';
      pill.classList.add('hidden');
      wrap.classList.add('hidden');
      hint.classList.add('hidden');
      if (this.gestureSphere) {
        this.gestureSphere.setExplode(false);
        this.gestureSphere.setHandState(false, 0.5, 0.5);
      }
    }
  }

  // --- WRAPPERS FOR COMPATIBILITY ---

  openArcade() {
    if (!this.arcade.loaded || this.arcadeIsOpen) return;
    if (window.location.hash !== '#arcade') {
      window.history.pushState({ arcadeFromPortfolio: true }, '', '#arcade');
    }
    this.syncArcadeRoute();
  }

  closeArcade() {
    if (!this.arcade.isOpen) return;
    if (window.location.hash === '#arcade' && window.history.state?.arcadeFromPortfolio) {
      window.history.back();
    } else {
      if (window.location.hash === '#arcade') {
        window.history.replaceState(null, '', '#home');
      }
      this.syncArcadeRoute();
    }
  }

  syncArcadeRoute() {
    if (window.location.hash === '#arcade') {
      if (!this.arcade.loaded || this.arcadeIsOpen || this.isGoHomeActive) return;
      if (!this.arcade.isHome) {
        window.scrollTo({ top: 0, behavior: 'instant' });
        this.arcade.show();
      }
      this.viewManager.openArcade();
    } else if (this.arcade.isOpen) {
      this.viewManager.closeArcade();
    }
  }

  toggleGoHomeView(active) {
    this.viewManager.toggleGoHomeView(active);
  }

  handlePopState() {
    this.syncArcadeRoute();
    const isGohomeInHash = window.location.hash === '#gohome';
    if (this.isGoHomeActive && !isGohomeInHash) {
      // User hit Back button in browser while in Go Home view
      this.toggleGoHomeView(false);
    } else if (!this.isGoHomeActive && isGohomeInHash) {
      // User hit Forward button in browser back to Go Home
      this.toggleGoHomeView(true);
    }
  }

  startLoop() {
    this.isRunning = true;
    const tick = () => {
      if (!this.isRunning) return;

      const dt = this.clock.getDelta();
      const elapsed = this.clock.elapsedTime;

      this.robot.update(dt, elapsed);
      this.arcade.update(dt, this.isArcadeGameRunning);
      if (this.doraemonDoor) this.doraemonDoor.update(dt, elapsed);
      // Sphere always renders — camera only activates with AI button
      if (this.gestureSphere) {
        const placeholder = document.querySelector('.profile-placeholder');
        if (placeholder) {
          // Pass the card's screen rect directly — no 3D projection needed
          const cardRect = placeholder.getBoundingClientRect();
          this.gestureSphere.update(dt, cardRect);
          this.gestureSphere.render();
        }
      }


      if (this.isArcadeGameRunning) {
        this.gameManager.update(dt);
      }

      if (this.isGameActive) {
        this.gun.update(dt);
        this.mosquito.update(dt);
      }

      if (!this.arcadeIsOpen && !this.isGoHomeActive && (!this.doraemonDoor || !this.doraemonDoor.isOpening)) {
        const rp = this.robot.group.position;
        this.sceneManager.cameraCtrl.setTarget(rp.x * 0.12 + 0.3, 0.9, 7);
        this.sceneManager.cameraCtrl.setLookAt(rp.x * 0.25, 0.3, rp.z);
      }

      // Chat & UI
      const cam = this.sceneManager.cameraCtrl.camera;
      this.robotChat.update(cam, this.arcadeIsOpen, this.arcadeHovered);
      this.sceneManager.cameraCtrl.update(dt);

      // Background Particles
      if (this.sceneManager.scene.userData.particles) {
        const p = this.sceneManager.scene.userData.particles;
        p.rotation.y += dt * 0.03;
        p.rotation.x += dt * 0.01;
      }

      this.sceneManager.render();
      this.gun.renderHUD();

      requestAnimationFrame(tick);
    };

    tick();
  }

  hideLoader() {
    const loader = document.querySelector('#loader');
    if (loader) {
      loader.style.opacity = '0';
      setTimeout(() => loader.remove(), 800);
    }
  }
}
