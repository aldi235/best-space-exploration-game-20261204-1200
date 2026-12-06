// Tiny WebAudio synth: soft blips for the chart room, a rising sweep for warp.
// Audio only starts after the player's first interaction, and M mutes it.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  click() { tone(660, 0.07, "sine", 0.05); },
  select() { tone(880, 0.09, "triangle", 0.05, 1174); },
  warp() { tone(180, 0.7, "sawtooth", 0.045, 1400); tone(90, 0.7, "sine", 0.07, 720); },
  arrive() { tone(523, 0.16, "triangle", 0.06); setTimeout(() => tone(784, 0.2, "triangle", 0.06), 110); },
  survey() { tone(1046, 0.25, "sine", 0.05, 1568); },
  perfect() { [784, 988, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.18, "triangle", 0.06), i * 90)); },
  alarm() { tone(220, 0.3, "square", 0.04, 165); },
  coin() { tone(1318, 0.1, "square", 0.035); setTimeout(() => tone(1760, 0.16, "square", 0.035), 80); },
  event() { tone(440, 0.22, "triangle", 0.06, 554); },
};
