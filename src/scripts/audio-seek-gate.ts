export interface SeekableAudio extends EventTarget {
  currentTime: number;
  readonly readyState: number;
  readonly seeking: boolean;
  readonly paused: boolean;
  muted: boolean;
  pause(): void;
}

// A successful currentTime assignment does not mean that a mobile media engine
// has actually sought. Keep audio silent until decoded playback is at target.
export class AudioSeekGate {
  private target: number | undefined;
  private originalMuted = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private startedAt: number | undefined;
  private audio: SeekableAudio;
  private onReady: () => void;
  private onTimeout: () => void;
  private timeoutMs: number;
  private readonly events = ['loadedmetadata', 'loadeddata', 'canplay', 'progress', 'seeked', 'playing', 'timeupdate', 'pause'];
  constructor(audio: SeekableAudio, onReady: () => void, onTimeout: () => void, timeoutMs = 20_000) {
    this.audio = audio;
    this.onReady = onReady;
    this.onTimeout = onTimeout;
    this.timeoutMs = timeoutMs;
    this.events.forEach(event => audio.addEventListener(event, this.reconcile));
  }
  get pending() { return this.target !== undefined; }
  seek(time: number) {
    if (!Number.isFinite(time) || time < 0) throw new Error('Invalid audio position');
    if (!this.pending) this.originalMuted = this.audio.muted;
    this.target = time;
    this.startedAt = undefined;
    this.audio.muted = true;
    this.reconcile();
  }
  cancel() {
    clearTimeout(this.timer);
    if (this.pending) this.audio.muted = this.originalMuted;
    this.target = undefined;
    this.startedAt = undefined;
  }
  private reconcile = () => {
    clearTimeout(this.timer);
    if (this.target === undefined) return;
    const atTarget = Math.abs(this.audio.currentTime - this.target) < .15;
    // Do not clear the gate while paused: some WebViews reset to zero on the
    // first play(), even if a paused seek appeared to succeed.
    if (!this.audio.paused && this.audio.readyState >= 2 && !this.audio.seeking && atTarget) {
      this.cancel();
      this.onReady();
      return;
    }
    if (this.audio.readyState >= 1 && !this.audio.seeking && !atTarget) {
      try { this.audio.currentTime = this.target; } catch { /* Retry when media becomes seekable. */ }
    }
    if (this.audio.paused) { this.startedAt = undefined; return; }
    this.startedAt ??= Date.now();
    if (Date.now() - this.startedAt >= this.timeoutMs) {
      this.audio.pause();
      this.cancel();
      this.onTimeout();
      return;
    }
    this.timer = setTimeout(this.reconcile, 150);
  };
}
