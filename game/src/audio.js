// Synthesized WebAudio: engine hum, drift screech, boost whoosh, item chime,
// spin wobble and a finish fanfare. No audio files, no network.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(master);
    engineOsc.start();
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    engine(speedRatio, drifting, racing) {
      if (!ctx || !engineOsc) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(64 + speedRatio * 235 + (drifting ? 42 : 0), t, 0.06);
      engineGain.gain.setTargetAtTime(racing ? 0.045 + speedRatio * 0.05 : 0, t, 0.09);
    },
    countdown(final) { tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.2); },
    itemPickup() { tone(660, 0.12, 'triangle', 0.2, 990); },
    boost(tier) { tone(tier === 2 ? 300 : 380, 0.42, 'sawtooth', 0.14, tier === 2 ? 1250 : 950); },
    hit() { tone(520, 0.5, 'square', 0.16, 130); },
    lap() { tone(784, 0.16, 'triangle', 0.2); setTimeout(() => tone(1046, 0.24, 'triangle', 0.2), 130); },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.22), i * 150));
    },
    click() { tone(740, 0.07, 'triangle', 0.12); },
  };
}
