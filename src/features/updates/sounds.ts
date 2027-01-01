// Local Web Audio tones work without a network request. Browsers require a user gesture first.
const key = 'estehlaky.sounds';
let context: AudioContext | undefined;
let enabled = true;
try { enabled = localStorage.getItem(key) !== 'off'; } catch { /* use the in-memory preference */ }

export const soundsEnabled = () => enabled;

function unlock() {
  if (!enabled || context?.state === 'running') return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
  } catch { /* Audio can be unavailable or blocked by browser policy. */ }
}

export function setSoundsEnabled(on: boolean) {
  enabled = on;
  try { localStorage.setItem(key, on ? 'on' : 'off'); } catch { /* use this tab only */ }
  if (on) unlock();
}

export function listenForAudioPermission() {
  window.addEventListener('click', unlock, true);
  window.addEventListener('keydown', unlock, true);
  window.addEventListener('storage', event => {
    if (event.key === key) enabled = event.newValue !== 'off';
  });
}

type Kind = 'message' | 'notification';

export function createChime() {
  const seen = new Set<string>();
  const last = { message: -Infinity, notification: -Infinity };
  return (kind: Kind, id: unknown) => {
    if (typeof id !== 'string' || !id || seen.has(kind + id)) return;
    seen.add(kind + id);
    if (seen.size > 128) seen.delete(seen.values().next().value!);
    const audio = context;
    if (!enabled || audio?.state !== 'running' || audio.currentTime - last[kind] < 0.35) return;
    try {
      const start = last[kind] = audio.currentTime;
      const notes = kind === 'message' ? [740] : [523, 784];
      notes.forEach((frequency, i) => {
        const at = start + i * 0.11;
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        tone.frequency.value = frequency;
        volume.gain.setValueAtTime(0, at);
        volume.gain.linearRampToValueAtTime(0.075, at + 0.012);
        volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
        tone.connect(volume).connect(audio.destination);
        tone.start(at);
        tone.stop(at + 0.25);
      });
    } catch { /* A failed chime must never interfere with live updates. */ }
  };
}
