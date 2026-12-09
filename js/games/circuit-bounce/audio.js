const NOTE_GAP = 0.018;
const ATTACK = 0.004;
const FLOOR_GAIN = 0.001;
const MASTER_VOLUME = 0.45;
const HIGH_SCORE_KEY = 'circuit-bounce-high-score';

// Notes are [frequency, duration in milliseconds, optional glide destination].
const SOUNDS = {
  PADDLE_HIT: { peak: 0.38, notes: [[820, 45, 620]] },
  WALL_HIT: { peak: 0.27, notes: [[260, 40, 200]] },
  BRICK_BREAK: { notes: [[880, 45], [1320, 65]] },
  GOLD_BRICK_HIT: { waveform: 'triangle', notes: [[220, 90, 100]] },
  LIFE_LOST: { jingle: true, notes: [[440, 150], [220, 230]] },
  LEVEL_COMPLETE: { jingle: true, notes: [[523.25, 120], [659.25, 120], [783.99, 280]] },
  GAME_OVER: { jingle: true, notes: [[659.25, 150], [587.33, 150], [523.25, 160], [392, 220], [261.63, 430, 230]] },
  HIGH_SCORE: { jingle: true, notes: [[523.25, 80], [659.25, 80], [783.99, 80], [1046.5, 130], [783.99, 80], [1046.5, 290]] },
};

export class CircuitBounceAudio {
  constructor() {
    this.voices = new Set();
    this.effectsThisFrame = new Set();
    this.effectsUntil = 0;
    this.jinglesUntil = 0;
    this.bestScore = 0;
  }

  unlock() {
    try {
      if (!this.context) {
        const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioContext) return;
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = MASTER_VOLUME * 0.20;
        this.master.connect(this.context.destination);
      }
      if (this.context.state !== 'running') this.context.resume().catch(() => {});
    } catch {
      // The game remains playable if audio is unavailable.
    }
  }

  beginFrame() {
    this.effectsThisFrame.clear();
  }

  play(id) {
    if (this.context?.state !== 'running' || !this.master) return;
    const sound = SOUNDS[id];
    const now = this.context.currentTime;
    const { jingle, notes } = sound;
    if (!jingle) {
      if (now < this.jinglesUntil || this.effectsThisFrame.has(id)) return;
      this.effectsThisFrame.add(id);
    }

    let start = jingle ? Math.max(now, this.effectsUntil, this.jinglesUntil) : now;
    let end = start;
    for (const [frequency, duration, glideTo] of notes) {
      end = start + duration / 1000;
      this.scheduleNote(sound, frequency, glideTo, start, end);
      start = end + NOTE_GAP;
    }
    if (jingle) this.jinglesUntil = end;
    else this.effectsUntil = Math.max(this.effectsUntil, end);
  }

  scheduleNote(sound, frequency, glideTo, start, end) {
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = sound.waveform ?? 'square';
    oscillator.frequency.setValueAtTime(frequency, start);
    if (glideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(glideTo, end);
    envelope.gain.setValueAtTime(FLOOR_GAIN, start);
    envelope.gain.linearRampToValueAtTime(sound.peak ?? 0.65, start + ATTACK);
    envelope.gain.exponentialRampToValueAtTime(FLOOR_GAIN, end);
    oscillator.connect(envelope);
    envelope.connect(this.master);

    const voice = { oscillator, envelope };
    this.voices.add(voice);
    oscillator.onended = () => this.disconnect(voice);
    oscillator.start(start);
    oscillator.stop(end);
  }

  disconnect(voice) {
    voice.oscillator.onended = null;
    voice.oscillator.disconnect();
    voice.envelope.disconnect();
    this.voices.delete(voice);
  }

  stop() {
    for (const voice of this.voices) {
      voice.oscillator.stop();
      this.disconnect(voice);
    }
    this.beginFrame();
    this.effectsUntil = 0;
    this.jinglesUntil = 0;
  }

  playHighScoreIfNew(score) {
    try {
      const savedScore = Number(globalThis.localStorage?.getItem(HIGH_SCORE_KEY));
      if (Number.isFinite(savedScore)) this.bestScore = Math.max(this.bestScore, savedScore);
    } catch {
      // Keep the record for this session if storage is unavailable.
    }
    if (score <= this.bestScore) return;

    this.bestScore = score;
    try {
      globalThis.localStorage?.setItem(HIGH_SCORE_KEY, String(score));
    } catch {
      // The in-memory record still prevents replaying the same achievement.
    }
    this.play('HIGH_SCORE');
  }
}
