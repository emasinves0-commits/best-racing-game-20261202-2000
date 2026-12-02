// audio.js — synthesized sound for TIDELOCK GP (WebAudio, no assets).
//
// The engine is a sawtooth oscillator whose pitch tracks speed through a
// lowpass filter; tire screech is band-passed noise while drifting; rain is
// soft filtered noise; countdown beeps, scrape thuds, pit chimes and a
// little finish arpeggio round it out. Everything starts on the first user
// gesture, as browsers require, and M mutes the master gain.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.skid = null;
    this.rainGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);

    // Engine voice.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 60;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 500;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();

    // Noise buffer shared by skid and rain.
    const len = this.ctx.sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.skidSrc = this.ctx.createBufferSource();
    this.skidSrc.buffer = buffer; this.skidSrc.loop = true;
    this.skidFilter = this.ctx.createBiquadFilter();
    this.skidFilter.type = 'bandpass';
    this.skidFilter.frequency.value = 1400;
    this.skidFilter.Q.value = 2.2;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;
    this.skidSrc.connect(this.skidFilter).connect(this.skidGain).connect(this.master);
    this.skidSrc.start();

    this.rainSrc = this.ctx.createBufferSource();
    this.rainSrc.buffer = buffer; this.rainSrc.loop = true;
    this.rainSrc.playbackRate.value = 0.7;
    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 900;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    this.rainSrc.connect(this.rainFilter).connect(this.rainGain).connect(this.master);
    this.rainSrc.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  update(player, env, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const speedFrac = Math.min(1, Math.abs(player.fwdSpeed) / player.def.topSpeed);
    const freq = 55 + speedFrac * 240 + (player.lastInput && player.lastInput.throttle > 0 ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(400 + speedFrac * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.055 + speedFrac * 0.05 : 0.02, t, 0.1);
    const skid = player.drifting ? 0.16 : Math.abs(player.latSpeed) > 60 ? 0.07 : 0;
    this.skidGain.gain.setTargetAtTime(skid, t, 0.05);
    this.rainGain.gain.setTargetAtTime(env.rain * 0.05, t, 0.4);
  }

  beep(final) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = final ? 880 : 440;
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (final ? 0.5 : 0.18));
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + 0.55);
  }

  thud() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + 0.16);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + 0.2);
  }

  chime() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [660, 880].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.1, t + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.3);
      osc.connect(gain).connect(this.master);
      osc.start(t + i * 0.12); osc.stop(t + i * 0.12 + 0.32);
    });
  }

  fanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.12, t + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 0.4);
      osc.connect(gain).connect(this.master);
      osc.start(t + i * 0.14); osc.stop(t + i * 0.14 + 0.42);
    });
  }
}
