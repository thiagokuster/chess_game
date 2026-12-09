/**
 * Áudio de escritório. Os buffers são baixados na carga da página e o
 * AudioContext só nasce no primeiro clique ou tecla (política do navegador).
 */

export type SfxCue =
  | 'move'
  | 'capture'
  | 'check'
  | 'castle'
  | 'promotion'
  | 'victory'
  | 'defeat'
  | 'draw'
  | 'illegal'
  | 'start'
  | 'tick'
  | 'drawoffer'
  | 'notify';

export interface AudioPrefs {
  muted: boolean;
  sfx: number;
  ambient: number;
  music: number;
}

const STORAGE_KEY = 'royale_chess_audio';
const VARIATIONS = [1, 2, 3] as const;

const CUE_FILE: Record<SfxCue, string> = {
  move: 'move',
  capture: 'capture',
  check: 'check',
  castle: 'castle',
  promotion: 'promotion',
  victory: 'victory',
  defeat: 'defeat',
  draw: 'draw',
  illegal: 'illegal',
  start: 'start',
  tick: 'tick',
  drawoffer: 'drawoffer',
  notify: 'notify'
};

function cueUrl(cue: SfxCue, n: number) {
  return `/audio/sfx/${CUE_FILE[cue]}-${n}.wav`;
}

const AMBIENT_URL = '/audio/ambient/office-loop.wav';
const MUSIC_URL = '/audio/music/office-music.wav';

const DEFAULT_PREFS: AudioPrefs = {
  muted: true,
  sfx: 0.8,
  ambient: 0.22,
  music: 0
};

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function loadPrefs(): AudioPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
    return {
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_PREFS.muted,
      sfx: clamp01(parsed.sfx ?? DEFAULT_PREFS.sfx),
      ambient: clamp01(parsed.ambient ?? DEFAULT_PREFS.ambient),
      music: clamp01(parsed.music ?? DEFAULT_PREFS.music)
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

type LoopKind = 'ambient' | 'music';

class OfficeAudio {
  private prefs: AudioPrefs = loadPrefs();
  private listeners = new Set<() => void>();
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private unlocked = false;
  private visible = typeof document === 'undefined' || document.visibilityState !== 'hidden';
  private raw = new Map<string, ArrayBuffer>();
  private buffers = new Map<string, AudioBuffer>();
  private loops = new Map<LoopKind, AudioBufferSourceNode>();
  private prefetchStarted = false;

  constructor() {
    if (typeof window === 'undefined') return;
    this.prefetch();
    const arm = () => {
      void this.unlock();
    };
    window.addEventListener('pointerdown', arm, { once: true });
    window.addEventListener('keydown', arm, { once: true });
    document.addEventListener('visibilitychange', () => {
      this.visible = document.visibilityState !== 'hidden';
      void this.syncRunning();
    });
  }

  get enabled() {
    return !this.prefs.muted;
  }

  set enabled(value: boolean) {
    this.patch({ muted: !value });
  }

  getSnapshot(): AudioPrefs {
    return this.prefs;
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setSfx(value: number) {
    this.patch({ sfx: clamp01(value) });
  }

  setAmbient(value: number) {
    this.patch({ ambient: clamp01(value) });
  }

  setMusic(value: number) {
    this.patch({ music: clamp01(value) });
  }

  move() {
    this.play('move');
  }
  capture() {
    this.play('capture');
  }
  castle() {
    this.play('castle');
  }
  check() {
    this.play('check');
  }
  promote() {
    this.play('promotion');
  }
  victory() {
    this.play('victory');
  }
  defeat() {
    this.play('defeat');
  }
  draw() {
    this.play('draw');
  }
  illegal() {
    this.play('illegal');
  }
  gameStart() {
    this.play('start');
  }
  tick() {
    this.play('tick');
  }
  drawOffer() {
    this.play('drawoffer');
  }
  notify() {
    this.play('notify');
  }

  private patch(partial: Partial<AudioPrefs>) {
    this.prefs = {
      muted: partial.muted ?? this.prefs.muted,
      sfx: partial.sfx ?? this.prefs.sfx,
      ambient: partial.ambient ?? this.prefs.ambient,
      music: partial.music ?? this.prefs.music
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.prefs));
    } catch {
      /* ignore */
    }
    this.applyGains();
    void this.syncRunning();
    this.listeners.forEach((listener) => listener());
  }

  private prefetch() {
    if (this.prefetchStarted) return;
    this.prefetchStarted = true;
    const urls = [
      AMBIENT_URL,
      MUSIC_URL,
      ...((Object.keys(CUE_FILE) as SfxCue[]).flatMap((cue) => VARIATIONS.map((n) => cueUrl(cue, n))))
    ];
    for (const url of urls) {
      void fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (!buf) return;
          this.raw.set(url, buf);
          void this.decodeOne(url);
        })
        .catch(() => undefined);
    }
  }

  private async unlock() {
    if (this.unlocked) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.sfxGain = this.ctx.createGain();
    this.ambientGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain.connect(this.ctx.destination);
    this.ambientGain.connect(this.ctx.destination);
    this.musicGain.connect(this.ctx.destination);
    this.unlocked = true;
    this.applyGains();
    await this.decodeAll();
    await this.syncRunning();
  }

  private async decodeOne(url: string) {
    const ctx = this.ctx;
    const data = this.raw.get(url);
    if (!ctx || !data || this.buffers.has(url)) return;
    try {
      this.buffers.set(url, await ctx.decodeAudioData(data.slice(0)));
    } catch {
      return;
    }
    if (url === AMBIENT_URL) this.ensureLoop('ambient', AMBIENT_URL, this.prefs.ambient);
    if (url === MUSIC_URL) this.ensureLoop('music', MUSIC_URL, this.prefs.music);
  }

  private async decodeAll() {
    await Promise.all([...this.raw.keys()].map((url) => this.decodeOne(url)));
  }

  private applyGains() {
    const now = this.ctx?.currentTime ?? 0;
    const audible = !this.prefs.muted && this.visible;
    this.sfxGain?.gain.setTargetAtTime(audible ? this.prefs.sfx : 0, now, 0.02);
    this.ambientGain?.gain.setTargetAtTime(audible ? this.prefs.ambient * 0.45 : 0, now, 0.05);
    this.musicGain?.gain.setTargetAtTime(audible ? this.prefs.music * 0.35 : 0, now, 0.05);
  }

  private async syncRunning() {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.visible || this.prefs.muted) {
      if (ctx.state === 'running') await ctx.suspend().catch(() => undefined);
      return;
    }
    if (ctx.state === 'suspended') await ctx.resume().catch(() => undefined);
    await this.decodeAll();
    this.ensureLoop('ambient', AMBIENT_URL, this.prefs.ambient);
    this.ensureLoop('music', MUSIC_URL, this.prefs.music);
  }

  private ensureLoop(kind: LoopKind, url: string, volume: number) {
    const ctx = this.ctx;
    const bus = kind === 'ambient' ? this.ambientGain : this.musicGain;
    const current = this.loops.get(kind);
    if (!ctx || !bus || volume <= 0.001 || this.prefs.muted || !this.visible) {
      if (current) {
        try {
          current.stop();
        } catch {
          /* already stopped */
        }
        this.loops.delete(kind);
      }
      return;
    }
    if (current) return;
    const buffer = this.buffers.get(url);
    if (!buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(bus);
    src.start();
    this.loops.set(kind, src);
    src.onended = () => {
      if (this.loops.get(kind) === src) this.loops.delete(kind);
    };
  }

  private play(cue: SfxCue) {
    if (this.prefs.muted || !this.visible || this.prefs.sfx <= 0.001) return;
    const n = VARIATIONS[Math.floor(Math.random() * VARIATIONS.length)];
    const url = cueUrl(cue, n);
    const buffer = this.buffers.get(url);
    const ctx = this.ctx;
    const bus = this.sfxGain;
    if (!ctx || !bus || !buffer) {
      this.playFallback(cue);
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = 0.95 + Math.random() * 0.1;
    src.connect(bus);
    src.start();
  }

  /** Se o wav ainda não carregou, um clique curto evita o silêncio total. */
  private playFallback(cue: SfxCue) {
    const ctx = this.ctx;
    const bus = this.sfxGain;
    if (!ctx || !bus) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const tone = cue === 'illegal' || cue === 'defeat' ? 180 : cue === 'tick' ? 1400 : 520;
    osc.type = cue === 'capture' ? 'square' : 'triangle';
    osc.frequency.value = tone * (0.95 + Math.random() * 0.1);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(bus);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  }
}

export const sound = new OfficeAudio();
