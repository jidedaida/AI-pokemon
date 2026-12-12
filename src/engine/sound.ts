/**
 * 基于 Web Audio API 的轻量街机音效合成器 + 宝可梦原声叫声播放器
 * 零外部音频包依赖，首次用户点击自动解锁 AudioContext
 */

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private beep(freq: number, duration: number, type: OscillatorType = 'triangle', gainVal = 0.14, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playClick() {
    this.beep(620, 0.06, 'triangle', 0.11);
  }

  /** 模拟街机投币金属叮当入槽声 */
  public playCoinInsert() {
    this.beep(988, 0.07, 'square', 0.12, 0);
    this.beep(1318.5, 0.22, 'square', 0.13, 0.07);
  }

  public playSlideDisk() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playRouletteTick(high = false) {
    this.beep(high ? 980 : 540, 0.035, 'square', 0.06);
  }

  public playRouletteStop(isJackpot: boolean) {
    if (isJackpot) {
      this.beep(523.25, 0.12, 'triangle', 0.16, 0);
      this.beep(659.25, 0.12, 'triangle', 0.16, 0.07);
      this.beep(783.99, 0.15, 'triangle', 0.18, 0.14);
      this.beep(1046.5, 0.28, 'sawtooth', 0.14, 0.21);
    } else {
      this.beep(440, 0.09, 'triangle', 0.15, 0);
      this.beep(660, 0.14, 'triangle', 0.15, 0.06);
    }
  }

  public playMashHit(progress01: number) {
    const baseFreq = 320 + progress01 * 560;
    this.beep(baseFreq, 0.055, 'sawtooth', 0.1);
  }

  public playAttackHit(superEffective: boolean) {
    const ctx = this.getContext();
    if (!ctx) return;
    // 低频冲击波
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(superEffective ? 220 : 160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
    gain.gain.setValueAtTime(superEffective ? 0.24 : 0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);

    if (superEffective) {
      this.beep(880, 0.1, 'square', 0.12, 0.04);
      this.beep(1174, 0.18, 'square', 0.12, 0.1);
    }
  }

  public playBallShake() {
    this.beep(260, 0.08, 'sine', 0.14, 0);
    this.beep(360, 0.1, 'sine', 0.12, 0.09);
  }

  public playCatchSuccess(isSuperstar: boolean) {
    const notes = isSuperstar
      ? [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.beep(n, i === notes.length - 1 ? 0.45 : 0.14, 'triangle', 0.16, i * 0.1);
    });
  }

  public playCatchFail() {
    this.beep(392, 0.15, 'sawtooth', 0.12, 0);
    this.beep(311, 0.18, 'sawtooth', 0.12, 0.14);
    this.beep(233, 0.3, 'sawtooth', 0.12, 0.28);
  }

  public playDispenseTag() {
    // 模拟街机塑料星盘从出卡口滑落“咔哒-叮！”
    this.beep(180, 0.08, 'square', 0.12, 0);
    this.beep(880, 0.12, 'triangle', 0.14, 0.12);
    this.beep(1320, 0.32, 'triangle', 0.16, 0.22);
  }

  public playCry(cryPath: string) {
    if (this.muted || !cryPath) return;
    try {
      const audio = new Audio(cryPath);
      audio.volume = 0.38;
      audio.play().catch(() => {});
    } catch {
      // ignore autoplay restriction
    }
  }
}

export const soundEngine = new ArcadeSoundEngine();
