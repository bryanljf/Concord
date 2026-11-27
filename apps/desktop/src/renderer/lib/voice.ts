import {
  VOICE_REMEMBERED_USERS_MAX,
  VOICE_TRACK_NAME,
  VOICE_VOLUME_DEFAULT,
  VOICE_VOLUME_MAX,
  VOICE_VOLUME_MIN,
  isAuxiliaryIdentity,
  isJamBotIdentity,
} from '@concord/shared';
import type { VoiceShortcutAction } from '../../preload/api';
import type { Settings } from './concord';

/**
 * Whether a published track is somebody's voice: the voice track name on the microphone source,
 * from a person (the jam bot publishes under the same source, and hidden windows never do).
 */
export function isVoicePublication(identity: string, source: string, trackName: string): boolean {
  return (
    trackName === VOICE_TRACK_NAME &&
    source === 'microphone' &&
    !isJamBotIdentity(identity) &&
    !isAuxiliaryIdentity(identity)
  );
}

/** A per-person voice volume: an integer in 0–200 %; anything that is not a finite number → 100. */
export function clampVoiceVolume(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return VOICE_VOLUME_DEFAULT;
  return Math.min(VOICE_VOLUME_MAX, Math.max(VOICE_VOLUME_MIN, Math.round(value)));
}

/**
 * Linear gain of a voice volume: quadratic up to 100 % (finer control when quiet), then linear
 * up to 2× (200 %, about +6 dB). Continuous and monotonic; muted is silent.
 */
export function voiceVolumeToGain(volume: number, muted: boolean): number {
  if (muted) return 0;
  const v = clampVoiceVolume(volume);
  if (v <= VOICE_VOLUME_DEFAULT) return (v / VOICE_VOLUME_DEFAULT) ** 2;
  return 1 + (v - VOICE_VOLUME_DEFAULT) / VOICE_VOLUME_DEFAULT;
}

/**
 * Constraints of the raw microphone capture. Noise suppression is the browser's only in
 * 'standard' mode (the others run in the voice processor); mono at 48 kHz, what Opus wants.
 */
export function audioCaptureConstraints(
  s: Pick<
    Settings,
    'voiceInputDeviceId' | 'noiseSuppression' | 'echoCancellation' | 'autoGainControl'
  >,
): MediaTrackConstraints {
  const constraints: MediaTrackConstraints = {
    echoCancellation: s.echoCancellation,
    autoGainControl: s.autoGainControl,
    noiseSuppression: s.noiseSuppression === 'standard',
    channelCount: 1,
    sampleRate: 48000,
  };
  if (s.voiceInputDeviceId !== null) constraints.deviceId = { exact: s.voiceInputDeviceId };
  return constraints;
}

/** The last `VOICE_REMEMBERED_USERS_MAX` entries of a list. */
function lastEntries<T>(items: readonly T[]): T[] {
  return items.slice(-VOICE_REMEMBERED_USERS_MAX);
}

/**
 * Remembered volumes after setting `userId` to `volume`: a new object where 100 % removes the
 * entry and a changed one moves to the end, so the oldest are the ones dropped at the limit.
 */
export function rememberVoiceVolume(
  map: Readonly<Record<string, number>>,
  userId: string,
  volume: number,
): Record<string, number> {
  const entries = Object.entries(map).filter(([id]) => id !== userId);
  const clamped = clampVoiceVolume(volume);
  if (clamped !== VOICE_VOLUME_DEFAULT) entries.push([userId, clamped]);
  return Object.fromEntries(lastEntries(entries));
}

/** The locally muted people after toggling `userId` (added at the end / removed). */
export function toggleVoiceUserMute(list: readonly string[], userId: string): string[] {
  if (list.includes(userId)) return list.filter((id) => id !== userId);
  return lastEntries([...list, userId]);
}

export interface VoiceSelfState {
  muted: boolean;
  deafened: boolean;
}

/**
 * Discord's rules: deafening keeps the mute as it was; un-muting while deafened lifts both;
 * otherwise mute flips.
 */
export function applyVoiceAction(
  state: VoiceSelfState,
  action: VoiceShortcutAction,
): VoiceSelfState {
  if (action === 'toggle_deafen') return { muted: state.muted, deafened: !state.deafened };
  if (state.deafened) return { muted: false, deafened: false };
  return { muted: !state.muted, deafened: state.deafened };
}

/** Nothing is sent: muted, or deafened (which mutes the microphone too). */
export function effectiveMicMuted(state: VoiceSelfState): boolean {
  return state.muted || state.deafened;
}

/** The chime of a change in your own state; null when nothing changed. */
export function voiceSelfChime(
  before: VoiceSelfState,
  after: VoiceSelfState,
): 'muted' | 'unmuted' | 'deafened' | 'undeafened' | null {
  if (before.deafened !== after.deafened) return after.deafened ? 'deafened' : 'undeafened';
  if (before.muted !== after.muted) return after.muted ? 'muted' : 'unmuted';
  return null;
}

/** pt-BR message for a microphone that could not be opened or published. */
export function voiceErrorMessage(err: unknown): string {
  const name = typeof err === 'object' && err !== null && 'name' in err ? String(err.name) : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'O acesso ao microfone foi negado. Libere o microfone nas configurações do sistema e tente de novo.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Nenhum microfone foi encontrado (ou o escolhido não está mais disponível).';
    case 'NotReadableError':
    case 'AbortError':
      return 'Não foi possível abrir o microfone: outro programa pode estar usando.';
    default:
      return 'Não foi possível ligar o microfone.';
  }
}
