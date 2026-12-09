const NOTE_GAP = 0.014;
const ATTACK = 0.004;
const FLOOR_GAIN = 0.001;
const MASTER_VOLUME = 0.58;
const HIGH_SCORE_KEY = 'neural-invaders-high-score';

const BOSS_THEMES = {
  'firewall-core': { notes: [110, 110, 130.81, 98, 110, 146.83, 130.81, 98], waveform: 'sawtooth', beat: 0.44, gate: 0.55 },
  'hydra-twin-turret': { notes: [146.83, 73.42, 164.81, 73.42, 146.83, 82.41, 196, 98], waveform: 'square', beat: 0.38, gate: 0.36 },
  'neural-overlord': { notes: [82.41, 123.47, 87.31, 130.81, 82.41, 116.54, 77.78, 110], waveform: 'triangle', beat: 0.34, gate: 0.83 },
};

const SOUNDS = {
  SHOOT: { peak: 0.4, waveform: 'square', notes: [[980, 42, 360]] },
  INTRO_BOOT: {
    peak: 0.45,
    waveform: 'square',
    noise: { duration: 0.18, freq: 1600, gain: 0.32 },
    notes: [[440, 45], [660, 45], [880, 65], [1174.66, 95]],
  },
  FIREWALL_WARNING: {
    jingle: true,
    peak: 0.65,
    waveform: 'sawtooth',
    noise: { duration: 0.25, freq: 1200, gain: 0.42 },
    notes: [[310, 170, 560], [310, 170, 560], [310, 190, 640]],
  },
  HYDRA_WARNING: {
    jingle: true, peak: 0.58, waveform: 'square',
    notes: [[146.83, 90], [293.66, 90], [164.81, 90], [329.63, 90], [440, 260]],
  },
  OVERLORD_WARNING: {
    jingle: true, peak: 0.62, waveform: 'triangle',
    noise: { duration: 0.36, freq: 1850, gain: 0.24 },
    notes: [[523.25, 150, 233.08], [196, 120], [207.65, 260, 81]],
  },
  TWIN_SHOOT: { peak: 0.42, waveform: 'square', notes: [[1080, 38, 420]] },
  SPREAD_SHOOT: { peak: 0.39, waveform: 'square', notes: [[920, 22, 1280], [1050, 38, 390]] },
  QUAD_SHOOT: { peak: 0.43, waveform: 'sawtooth', notes: [[860, 29, 310], [560, 35, 180]] },
  HYPER_SHOOT: { peak: 0.45, waveform: 'sawtooth', notes: [[1500, 25, 570], [940, 32, 220], [340, 31, 95]] },
  RAPID_SHOOT: { peak: 0.36, waveform: 'sawtooth', notes: [[1240, 32, 480]] },
  ENEMY_HIT: { peak: 0.46, waveform: 'triangle', notes: [[340, 45, 160]] },
  ENEMY_DESTROY: {
    peak: 0.55,
    waveform: 'square',
    noise: { duration: 0.11, freq: 950, gain: 0.45 },
    notes: [[520, 45, 210], [780, 58, 340]],
  },
  UFO_HIT: {
    peak: 0.62,
    waveform: 'square',
    noise: { duration: 0.18, freq: 1300, gain: 0.5 },
    notes: [[880, 55], [1174.66, 65], [1567.98, 120]],
  },
  UFO_HUM: { peak: 0.22, waveform: 'triangle', notes: [[620, 95, 760], [760, 95, 620]] },
  BOSS_HIT: {
    peak: 0.54,
    waveform: 'sawtooth',
    noise: { duration: 0.08, freq: 520, gain: 0.35 },
    notes: [[210, 60, 110]],
  },
  FIREWALL_CHARGE: {
    cue: true,
    peak: 0.48,
    waveform: 'sawtooth',
    notes: [[220, 160, 660], [660, 180, 1180]],
  },
  FIREWALL_LASER: {
    cue: true,
    peak: 0.72,
    waveform: 'sawtooth',
    noise: { duration: 0.36, freq: 1400, gain: 0.7 },
    notes: [[380, 140, 95], [150, 220, 75]],
  },
  HYDRA_CANNON: { cue: true, peak: 0.25, waveform: 'square', notes: [[205, 33, 92], [290, 28, 110]] },
  TURRET_DESTROY: {
    peak: 0.52, waveform: 'triangle', noise: { duration: 0.27, freq: 1450, gain: 0.53 },
    notes: [[390, 55, 155], [130, 170, 55]],
  },
  OVERLORD_CHARGE: { cue: true, peak: 0.56, waveform: 'triangle', notes: [[710, 95, 320], [390, 250, 1240]] },
  OVERLORD_LASER: {
    cue: true, peak: 0.68, waveform: 'sawtooth', noise: { duration: 0.26, freq: 2050, gain: 0.4 },
    notes: [[1200, 100, 260], [310, 195, 100]],
  },
  OVERLORD_TELEPORT: { cue: true, peak: 0.34, waveform: 'triangle', notes: [[760, 50, 230], [380, 80, 1050]] },
  OVERLORD_SLOW: { cue: true, peak: 0.34, waveform: 'square', notes: [[330, 65], [280, 65], [220, 110, 150]] },
  EMP_READY: { cue: true, peak: 0.46, waveform: 'triangle', notes: [[784, 55], [1174.66, 60], [1567.98, 130]] },
  BOSS_DESTROY: {
    jingle: true,
    peak: 0.74,
    waveform: 'sawtooth',
    noise: { duration: 0.5, freq: 720, gain: 0.78 },
    notes: [[220, 95, 110], [440, 95], [660, 115], [987.77, 280]],
  },
  EMP_NOVA: {
    jingle: true,
    peak: 0.75,
    waveform: 'sawtooth',
    noise: { duration: 0.35, freq: 1500, gain: 0.7 },
    notes: [[1500, 52, 590], [760, 120, 130], [135, 170, 53]],
  },
  WEAPON_UP: {
    jingle: true,
    peak: 0.66,
    waveform: 'square',
    notes: [[523.25, 60], [659.25, 60], [783.99, 60], [1046.5, 110], [1318.5, 160]],
  },
  PIERCE_PICKUP: { cue: true, peak: 0.52, waveform: 'triangle', notes: [[420, 48, 1100], [1320, 130, 1760]] },
  OVERDRIVE_PICKUP: { cue: true, peak: 0.52, waveform: 'square', notes: [[440, 42], [660, 42], [880, 42], [1320, 90]] },
  WINGMAN_PICKUP: { cue: true, peak: 0.5, waveform: 'triangle', notes: [[659.25, 72], [523.25, 72], [783.99, 120]] },
  SHIELD_PICKUP: { cue: true, peak: 0.52, waveform: 'sine', notes: [[392, 85], [523.25, 100], [659.25, 150]] },
  RADIO_LOG: {
    jingle: true, peak: 0.34, waveform: 'square', noise: { duration: 0.28, freq: 1800, gain: 0.3 },
    notes: [[710, 40], [620, 50], [710, 75]],
  },
  DECODE_LOG: { jingle: true, peak: 0.37, waveform: 'triangle', notes: [[440, 40], [587.33, 40], [783.99, 55], [1046.5, 120]] },
  SERVER_TRANSMISSION: {
    jingle: true, peak: 0.38, waveform: 'triangle', noise: { duration: 0.14, freq: 1550, gain: 0.21 },
    notes: [[587.33, 80], [440, 70], [659.25, 145]],
  },
  MISSION_COMPLETE: {
    jingle: true, peak: 0.62, waveform: 'triangle',
    notes: [[392, 105], [523.25, 105], [659.25, 145], [783.99, 150], [1046.5, 340]],
  },
  ENDLESS_START: {
    jingle: true, peak: 0.61, waveform: 'sawtooth',
    notes: [[130.81, 110], [196, 100], [261.63, 85], [311.13, 75], [392, 180, 523.25]],
  },
  SHIELD_BREAK: {
    peak: 0.58,
    waveform: 'sawtooth',
    noise: { duration: 0.16, freq: 1100, gain: 0.42 },
    notes: [[520, 95, 160]],
  },
  LIFE_LOST: {
    jingle: true,
    peak: 0.66,
    noise: { duration: 0.24, freq: 650, gain: 0.55 },
    notes: [[380, 130, 180], [180, 220, 105]],
  },
  WAVE_CLEAR: {
    jingle: true,
    peak: 0.6,
    notes: [[523.25, 80], [659.25, 80], [783.99, 95], [1046.5, 210]],
  },
  GAME_OVER: {
    jingle: true,
    peak: 0.65,
    notes: [[493.88, 130], [440, 130], [392, 150], [261.63, 360, 175]],
  },
  HIGH_SCORE: {
    jingle: true,
    peak: 0.65,
    notes: [[523.25, 75], [659.25, 75], [783.99, 75], [1046.5, 130], [1318.5, 240]],
  },
};

export class NeuralInvadersAudio {
  constructor() {
    this.voices = new Set();
    this.effectsThisFrame = new Set();
    this.effectsUntil = 0;
    this.jinglesUntil = 0;
    this.bestScore = 0;
    this.noiseBuffer = null;
    this.bossBeat = 0;
    this.nextBossBeat = 0;
  }

  unlock() {
    try {
      if (!this.context) {
        const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioContext) return;
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = MASTER_VOLUME;

        if (typeof this.context.createDynamicsCompressor === 'function') {
          const compressor = this.context.createDynamicsCompressor();
          compressor.threshold.value = -14;
          compressor.knee.value = 18;
          compressor.ratio.value = 6;
          this.master.connect(compressor);
          compressor.connect(this.context.destination);
        } else {
          this.master.connect(this.context.destination);
        }

        this.noiseBuffer = this.createNoiseBuffer();
      }
      if (this.context.state !== 'running') this.context.resume().catch(() => {});
    } catch {
      // Remain playable even if Web Audio is unavailable.
    }
  }

  createNoiseBuffer() {
    if (!this.context?.createBuffer) return null;
    const length = Math.floor(this.context.sampleRate * 0.5);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      channel[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  beginFrame() {
    this.effectsThisFrame.clear();
  }

  play(id, pitchScale = 1) {
    if (this.context?.state !== 'running' || !this.master) return;
    const sound = SOUNDS[id];
    if (!sound) return;

    const now = this.context.currentTime;
    const { jingle, cue, notes, noise } = sound;
    if (!jingle) {
      if ((!cue && now < this.jinglesUntil) || this.effectsThisFrame.has(id)) return;
      this.effectsThisFrame.add(id);
    }

    let start = jingle ? Math.max(now, this.effectsUntil, this.jinglesUntil) : now;
    const noiseEnd = noise && this.noiseBuffer ? start + noise.duration : start;
    if (noise && this.noiseBuffer) {
      this.scheduleNoise(noise, start);
    }

    let end = start;
    for (const [frequency, duration, glideTo] of notes) {
      end = start + duration / 1000;
      const f = frequency * pitchScale;
      const g = glideTo !== undefined ? glideTo * pitchScale : undefined;
      this.scheduleNote(sound, f, g, start, end);
      start = end + NOTE_GAP;
    }
    const soundEnd = Math.max(end, noiseEnd);
    if (jingle) this.jinglesUntil = soundEnd;
    else if (!cue) this.effectsUntil = Math.max(this.effectsUntil, soundEnd);
  }

  updateBossMusic(id, phase) {
    const theme = BOSS_THEMES[id];
    if (!theme || this.context?.state !== 'running') return;
    const now = this.context.currentTime;
    if (now < this.nextBossBeat || now < this.jinglesUntil) return;

    const frequency = theme.notes[this.bossBeat % theme.notes.length];
    const beatLength = theme.beat * [1, 0.85, 0.67][phase - 1];
    const peak = phase === 3 ? 0.18 : 0.13;
    const voice = this.scheduleNote({ ...theme, peak }, frequency, undefined, now, now + beatLength * theme.gate);
    voice.bossMusic = true;
    this.bossBeat++;
    this.nextBossBeat = now + beatLength;
  }

  stopBossMusic() {
    for (const voice of this.voices) {
      if (!voice.bossMusic) continue;
      voice.oscillator.stop();
      this.disconnect(voice);
    }
    this.bossBeat = 0;
    this.nextBossBeat = 0;
  }

  scheduleNoise(noise, start) {
    if (!this.context?.createBufferSource) return;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;

    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(noise.freq ?? 900, start);
    filter.frequency.exponentialRampToValueAtTime(140, start + noise.duration);

    const envelope = this.context.createGain();
    envelope.gain.setValueAtTime(FLOOR_GAIN, start);
    envelope.gain.linearRampToValueAtTime(noise.gain ?? 0.45, start + 0.008);
    envelope.gain.exponentialRampToValueAtTime(FLOOR_GAIN, start + noise.duration);

    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.master);

    const voice = { oscillator: source, envelope, extraNode: filter };
    this.voices.add(voice);
    source.onended = () => this.disconnect(voice);
    source.start(start);
    source.stop(start + noise.duration);
  }

  scheduleNote(sound, frequency, glideTo, start, end) {
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = sound.waveform ?? 'square';
    oscillator.frequency.setValueAtTime(frequency, start);
    if (glideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(glideTo, end);
    envelope.gain.setValueAtTime(FLOOR_GAIN, start);
    envelope.gain.linearRampToValueAtTime(sound.peak ?? 0.58, start + ATTACK);
    envelope.gain.exponentialRampToValueAtTime(FLOOR_GAIN, end);
    oscillator.connect(envelope);
    envelope.connect(this.master);

    const voice = { oscillator, envelope };
    this.voices.add(voice);
    oscillator.onended = () => this.disconnect(voice);
    oscillator.start(start);
    oscillator.stop(end);
    return voice;
  }

  disconnect(voice) {
    voice.oscillator.onended = null;
    voice.oscillator.disconnect();
    voice.envelope.disconnect();
    voice.extraNode?.disconnect();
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
    this.bossBeat = 0;
    this.nextBossBeat = 0;
  }

  playHighScoreIfNew(score) {
    try {
      const savedScore = Number(globalThis.localStorage?.getItem(HIGH_SCORE_KEY));
      if (Number.isFinite(savedScore)) this.bestScore = Math.max(this.bestScore, savedScore);
    } catch {
      // Ignore restricted storage errors.
    }
    if (score <= this.bestScore) return;

    this.bestScore = score;
    try {
      globalThis.localStorage?.setItem(HIGH_SCORE_KEY, String(score));
    } catch {
      // Keep best score in memory if storage is blocked.
    }
    this.play('HIGH_SCORE');
  }
}
