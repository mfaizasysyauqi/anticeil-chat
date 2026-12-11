export class StageAmbientSynth {
  private ctx: AudioContext | null = null;
  private isRunning = false;
  private timer: any = null;

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      const chords = [
        [261.63, 329.63, 392.0, 493.88], // Cmaj7
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 392.0], // G
      ];
      let chordIndex = 0;
      const playChord = () => {
        if (!this.isRunning || !this.ctx) return;
        const now = this.ctx.currentTime;
        const currentChord = chords[chordIndex % chords.length];
        chordIndex++;
        currentChord.forEach((freq) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(0.015, now + 1.2);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 4);
        });
      };
      playChord();
      this.timer = setInterval(playChord, 4000);
    } catch {
      // AudioContext gesture requirement handled
    }
  }

  stop() {
    this.isRunning = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch {}
      this.ctx = null;
    }
  }
}

export const ambientSynth = new StageAmbientSynth();
