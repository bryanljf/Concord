// ---------------------------------------------------------------------------
// Voice chat (Discord-like): being in a room is being in its voice channel
// ---------------------------------------------------------------------------

/**
 * Name of the voice track every person publishes (source Microphone). The jam bot also publishes
 * under the Microphone source, as `JAM_TRACK_NAME`: a voice track is one with this name from an
 * identity that is neither the jam bot nor auxiliary.
 */
export const VOICE_TRACK_NAME = 'concord:voice';

/** Participant attribute set to `'1'` while the person is deafened (`''` otherwise). */
export const VOICE_DEAFENED_ATTRIBUTE = 'concord.voice.deafened';

/** Per-person voice volume (percent), as on Discord: 0–200 %, 100 % by default. */
export const VOICE_VOLUME_MIN = 0;
export const VOICE_VOLUME_MAX = 200;
export const VOICE_VOLUME_DEFAULT = 100;

/** Microphone input volume (percent): 0–200 %, 100 % by default. */
export const VOICE_INPUT_VOLUME_MIN = 0;
export const VOICE_INPUT_VOLUME_MAX = 200;
export const VOICE_INPUT_VOLUME_DEFAULT = 100;

/** Manual input sensitivity (dBFS): the gate opens above it. */
export const VOICE_SENSITIVITY_MIN_DB = -100;
export const VOICE_SENSITIVITY_MAX_DB = 0;

/** Push-to-talk release delay (ms): 0–2000, 200 by default. */
export const PTT_RELEASE_DELAY_MIN_MS = 0;
export const PTT_RELEASE_DELAY_MAX_MS = 2000;
export const PTT_RELEASE_DELAY_DEFAULT_MS = 200;

/** At most this many remembered per-person volumes / local mutes are kept in settings. */
export const VOICE_REMEMBERED_USERS_MAX = 200;

/** Opus bitrate cap of a voice track (bps). */
export const VOICE_MAX_BITRATE = 64_000;
