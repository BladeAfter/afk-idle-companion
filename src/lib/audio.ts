import { getGraphicsConfig, isAppBackgrounded, subscribeGraphics } from "./graphics";

type SoundChannel = "music" | "sfx" | "combatSfx";

let ctx: AudioContext | null = null;
let bgmGain: GainNode | null = null;
let bgmOsc: OscillatorNode | null = null;

function channelEnabled(channel: SoundChannel): boolean {
  const { audio } = getGraphicsConfig();
  if (audio.masterVolume <= 0 || isAppBackgrounded()) return false;
  return audio[channel];
}

/** Lazily allocates Web Audio only when an enabled sound is actually triggered. */
function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try { ctx = new Ctor(); } catch { return null; }
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  return ctx;
}

export function stopAmbientMusic(): void {
  try { bgmOsc?.stop(); } catch { /* already stopped */ }
  bgmOsc?.disconnect();
  bgmGain?.disconnect();
  bgmOsc = null;
  bgmGain = null;
}

export function syncAudioLifecycle(): void {
  const { audio } = getGraphicsConfig();
  if (isAppBackgrounded() || audio.masterVolume <= 0 || (!audio.music && !audio.sfx && !audio.combatSfx)) {
    stopAmbientMusic();
    if (ctx && ctx.state === "running") void ctx.suspend().catch(() => undefined);
    return;
  }
  if (!audio.music) stopAmbientMusic();
  if (bgmGain && ctx) {
    bgmGain.gain.setTargetAtTime((audio.masterVolume / 100) * 0.025, ctx.currentTime, 0.08);
  }
}

if (typeof window !== "undefined") {
  subscribeGraphics(syncAudioLifecycle);
}

export function playTone(channel: "sfx" | "combatSfx", freq: number, durationSec = 0.08, type: OscillatorType = "triangle"): void {
  if (!channelEnabled(channel)) return;
  const audioCtx = ensureContext();
  if (!audioCtx) return;
  const vol = (getGraphicsConfig().audio.masterVolume / 100) * 0.09;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.01);
}

export const playUiClick = () => playTone("sfx", 540, 0.055, "sine");
export const playCombatHit = (crit = false) => playTone("combatSfx", crit ? 320 : 210, crit ? 0.11 : 0.07, crit ? "sawtooth" : "triangle");
export const playCombatVictory = () => {
  playTone("combatSfx", 523.25, 0.12, "triangle");
  setTimeout(() => playTone("combatSfx", 659.25, 0.16, "triangle"), 95);
};
export const hasActiveAudioContext = () => ctx !== null;