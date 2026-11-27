let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  context ??= new AudioContext();
  return context;
}

/** One note: a short sine blip (start offset and duration in seconds). */
type Note = readonly [frequency: number, offset: number, duration: number];

const PEAK = 0.07;
const ATTACK = 0.012;

function tone(audio: AudioContext, frequency: number, start: number, duration: number): void {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(PEAK, start + ATTACK);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function play(notes: readonly Note[]): void {
  const audio = getContext();
  if (!audio) return;
  void audio.resume().then(() => {
    const start = audio.currentTime;
    for (const [frequency, offset, duration] of notes) {
      tone(audio, frequency, start + offset, duration);
    }
  });
}

/** You muted the microphone: a short falling pair. */
export function playVoiceMuted(): void {
  play([
    [659.25, 0, 0.08],
    [493.88, 0.06, 0.12],
  ]);
}

/** You unmuted: the same pair, rising. */
export function playVoiceUnmuted(): void {
  play([
    [493.88, 0, 0.08],
    [659.25, 0.06, 0.12],
  ]);
}

/** You deafened (headphones off): a lower, longer falling trio. */
export function playVoiceDeafened(): void {
  play([
    [587.33, 0, 0.08],
    [440, 0.06, 0.08],
    [329.63, 0.12, 0.16],
  ]);
}

/** You undeafened: the trio rising. */
export function playVoiceUndeafened(): void {
  play([
    [329.63, 0, 0.08],
    [440, 0.06, 0.08],
    [587.33, 0.12, 0.16],
  ]);
}
