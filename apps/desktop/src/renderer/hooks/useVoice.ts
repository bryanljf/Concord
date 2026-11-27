import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  VOICE_DEAFENED_ATTRIBUTE,
  VOICE_MAX_BITRATE,
  VOICE_TRACK_NAME,
  isAuxiliaryIdentity,
  isJamBotIdentity,
  userIdOf,
} from '@concord/shared';
import {
  ConnectionState,
  LocalAudioTrack,
  RemoteAudioTrack,
  RoomEvent,
  Track,
  type LocalTrackPublication,
  type Room,
} from 'livekit-client';
import { createVoiceProcessor, type VoiceProcessor } from '../audio/voice/voiceProcessor';
import { capabilities } from '../lib/capabilities';
import { concord, type Settings } from '../lib/concord';
import { matchesKeyboard, matchesMouse } from '../lib/pttKey';
import {
  applyVoiceAction,
  audioCaptureConstraints,
  clampVoiceVolume,
  effectiveMicMuted,
  isVoicePublication,
  rememberVoiceVolume,
  toggleVoiceUserMute,
  voiceErrorMessage,
  voiceSelfChime,
  voiceVolumeToGain,
  type VoiceSelfState,
} from '../lib/voice';
import {
  playVoiceDeafened,
  playVoiceMuted,
  playVoiceUndeafened,
  playVoiceUnmuted,
} from '../lib/voiceSounds';
import type { RoomConnectionState } from './useRoom';

export interface VoicePeer {
  /** LiveKit identity. */
  identity: string;
  /** `userIdOf(identity)`. */
  userId: string;
  isLocal: boolean;
  /** Has a voice track (older apps do not). */
  inVoice: boolean;
  speaking: boolean;
  /** No audio flowing on purpose: the track is muted, or (yourself) muted / deafened. */
  micMuted: boolean;
  /** `VOICE_DEAFENED_ATTRIBUTE` is '1' (yourself: your own state). */
  deafened: boolean;
}

export type VoiceStatus = 'off' | 'starting' | 'on' | 'error';

export interface UseVoice {
  /** Voice is available and this window is connected to a room. */
  enabled: boolean;
  /** The local microphone. */
  status: VoiceStatus;
  /** pt-BR (permission denied, no device, device busy…); the others are still heard. */
  error: string | null;
  muted: boolean;
  deafened: boolean;
  /** Your gate is open and you are neither muted nor deafened. */
  transmitting: boolean;
  toggleMute(): void;
  toggleDeafen(): void;
  /** The current room by identity, yourself included. */
  peers: ReadonlyMap<string, VoicePeer>;
  /** 0–200 %. */
  volumeFor(userId: string): number;
  setVolumeFor(userId: string, volume: number): void;
  isLocallyMuted(userId: string): boolean;
  toggleLocalMute(userId: string): void;
  retry(): void;
}

export interface UseVoiceOptions {
  room: Room;
  connectionState: RoomConnectionState;
  settings: Settings | null;
  /** Persists mute / deafen / volumes / local mutes. */
  update(patch: Partial<Settings>): void | Promise<unknown>;
  selfIdentity: string;
  userId: string;
}

type RemotePeer = Omit<VoicePeer, 'isLocal'>;

const NO_PEERS: ReadonlyMap<string, RemotePeer> = new Map();

/** The slider fires on every step: the remembered volumes are written once it settles. */
const VOLUME_PERSIST_DELAY_MS = 400;

/** Everything that changes who is in the voice channel or what they are doing. */
const REMOTE_EVENTS = [
  RoomEvent.Connected,
  RoomEvent.Reconnected,
  RoomEvent.ParticipantConnected,
  RoomEvent.ParticipantDisconnected,
  RoomEvent.TrackPublished,
  RoomEvent.TrackUnpublished,
  RoomEvent.TrackSubscribed,
  RoomEvent.TrackUnsubscribed,
  RoomEvent.TrackMuted,
  RoomEvent.TrackUnmuted,
  RoomEvent.ActiveSpeakersChanged,
  RoomEvent.ParticipantAttributesChanged,
] as const;

interface MicSession {
  local: LocalAudioTrack;
  processor: VoiceProcessor;
}

interface MicState {
  status: VoiceStatus;
  error: string | null;
}

/** A remote voice track being played: the element carries up to 100 %, `boost` the rest. */
interface Playing {
  userId: string;
  boost: { source: MediaStreamAudioSourceNode; gain: GainNode } | null;
}

type SinkContext = AudioContext & { setSinkId?(id: string): Promise<void> };

function stopTrack(track: MediaStreamTrack | null): void {
  try {
    track?.stop();
  } catch {
    // Already stopped.
  }
}

function peersEqual(
  a: ReadonlyMap<string, RemotePeer>,
  b: ReadonlyMap<string, RemotePeer>,
): boolean {
  if (a.size !== b.size) return false;
  for (const [identity, x] of a) {
    const y = b.get(identity);
    if (
      !y ||
      x.inVoice !== y.inVoice ||
      x.speaking !== y.speaking ||
      x.micMuted !== y.micMuted ||
      x.deafened !== y.deafened
    ) {
      return false;
    }
  }
  return true;
}

function playChime(chime: ReturnType<typeof voiceSelfChime>): void {
  if (chime === 'muted') playVoiceMuted();
  else if (chime === 'unmuted') playVoiceUnmuted();
  else if (chime === 'deafened') playVoiceDeafened();
  else if (chime === 'undeafened') playVoiceUndeafened();
}

/**
 * The voice session of the main window: being in a room is being in its voice channel. Publishes
 * the microphone (through the voice processor: noise suppression, input volume, gate), subscribes
 * and plays everyone else's voice, and tracks who is speaking, muted or deafened.
 *
 * Remote voices play through their own <audio> elements, never the room's Web Audio mix:
 * Chromium's echo canceller only uses WebRTC / media-element playout as its reference, so audio
 * that goes out through Web Audio would not be cancelled for people on speakers. The element
 * carries up to 100 % of the gain; above it (up to 200 %) the extra goes through a separate Web
 * Audio path added on top, the only part the canceller does not see.
 */
export function useVoice(options: UseVoiceOptions): UseVoice {
  const { room, connectionState, settings, update, selfIdentity, userId } = options;
  const voiceCapable = capabilities().voice;
  const inRoom = connectionState === 'connected' || connectionState === 'reconnecting';
  const enabled = voiceCapable && inRoom;

  const [hydrated, setHydrated] = useState(false);
  const [self, setSelf] = useState<VoiceSelfState>({ muted: false, deafened: false });
  const [volumes, setVolumes] = useState<Readonly<Record<string, number>>>({});
  const [mutedUsers, setMutedUsers] = useState<readonly string[]>([]);
  const [mic, setMic] = useState<MicState>({ status: 'off', error: null });
  const [sessionLive, setSessionLive] = useState(false);
  const [restartKey, setRestartKey] = useState(0);
  const [transmitting, setTransmitting] = useState(false);
  const [pttPressed, setPttPressed] = useState(false);
  const [remote, setRemote] = useState<ReadonlyMap<string, RemotePeer>>(NO_PEERS);

  // The remembered state comes from the settings once, when they load; from then on it lives
  // here (the sliders must not wait for the round trip to disk) and is written back.
  if (!hydrated && settings) {
    setHydrated(true);
    setSelf({ muted: settings.voiceMuted, deafened: settings.voiceDeafened });
    setVolumes(settings.voiceVolumes);
    setMutedUsers(settings.voiceMutedUsers);
  }

  const selfRef = useRef(self);
  const volumesRef = useRef(volumes);
  const mutedRef = useRef(mutedUsers);
  const settingsRef = useRef(settings);
  const enabledRef = useRef(enabled);
  const updateRef = useRef(update);
  const sessionRef = useRef<MicSession | null>(null);
  const outputDeviceId = settings?.audioOutputDeviceId ?? null;
  const outputRef = useRef(outputDeviceId);
  const applyGains = useRef<(() => void) | null>(null);
  useEffect(() => {
    settingsRef.current = settings;
    enabledRef.current = enabled;
    updateRef.current = update;
    selfRef.current = self;
    volumesRef.current = volumes;
    mutedRef.current = mutedUsers;
    outputRef.current = outputDeviceId;
    applyGains.current?.();
  }, [settings, enabled, update, self, volumes, mutedUsers, outputDeviceId]);

  const persist = useCallback((patch: Partial<Settings>) => {
    Promise.resolve(updateRef.current(patch)).catch(() => undefined);
  }, []);

  const effMuted = effectiveMicMuted(self);

  // --- Mute / deafen -------------------------------------------------------------------

  const apply = useCallback(
    (action: 'toggle_mute' | 'toggle_deafen') => {
      const before = selfRef.current;
      const after = applyVoiceAction(before, action);
      if (after.muted === before.muted && after.deafened === before.deafened) return;
      selfRef.current = after;
      setSelf(after);
      persist({ voiceMuted: after.muted, voiceDeafened: after.deafened });
      if (enabledRef.current && settingsRef.current?.voiceSounds) {
        playChime(voiceSelfChime(before, after));
      }
    },
    [persist],
  );

  const toggleMute = useCallback(() => apply('toggle_mute'), [apply]);
  const toggleDeafen = useCallback(() => apply('toggle_deafen'), [apply]);

  useEffect(() => {
    if (!voiceCapable) return;
    return concord().onVoiceShortcut(apply);
  }, [voiceCapable, apply]);

  // --- Microphone ------------------------------------------------------------------------

  // A new capture is needed when the constraints change (device, echo, AGC, browser NS); the
  // rest of the settings reach the processor live.
  const captureKey = settings
    ? JSON.stringify(
        audioCaptureConstraints({
          voiceInputDeviceId: settings.voiceInputDeviceId,
          noiseSuppression: settings.noiseSuppression,
          echoCancellation: settings.echoCancellation,
          autoGainControl: settings.autoGainControl,
        }),
      )
    : null;
  // A full reconnect republishes the track by itself: the session survives it.
  const runMic =
    voiceCapable &&
    captureKey !== null &&
    (connectionState === 'connected' || (connectionState === 'reconnecting' && sessionLive));

  useEffect(() => {
    const initial = settingsRef.current;
    if (!runMic || !initial) return;
    let cancelled = false;
    let offTransmitting: (() => void) | null = null;
    let raw: MediaStreamTrack | null = null;
    let context: AudioContext | null = null;
    let local: LocalAudioTrack | null = null;
    let published = false;
    let onEnded: (() => void) | null = null;
    setMic({ status: 'starting', error: null });

    /** Idempotent: unpublishes, stops the processor and releases the device. */
    const release = async (): Promise<void> => {
      const track = local;
      local = null;
      offTransmitting?.();
      offTransmitting = null;
      if (onEnded) raw?.removeEventListener('ended', onEnded);
      if (track && sessionRef.current?.local === track) sessionRef.current = null;
      setSessionLive(false);
      setTransmitting(false);
      if (track) {
        if (published && room.state === ConnectionState.Connected) {
          await room.localParticipant.unpublishTrack(track, true).catch(() => undefined);
        }
        await track.stopProcessor().catch(() => undefined);
      }
      stopTrack(raw);
      context?.close().catch(() => undefined);
      context = null;
    };

    void (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioCaptureConstraints(initial),
        });
        raw = stream.getAudioTracks()[0] ?? null;
        for (const other of stream.getTracks()) if (other !== raw) stopTrack(other);
        if (!raw) throw new DOMException('No audio track', 'NotFoundError');
        if (cancelled) return void (await release());

        const processor = createVoiceProcessor({
          noiseSuppression: initial.noiseSuppression,
          inputVolume: initial.voiceInputVolume,
          mode: initial.voiceInputMode,
          sensitivityDb: initial.voiceSensitivityDb,
          pttPressed: false,
          pttReleaseDelayMs: initial.pushToTalkReleaseDelayMs,
        });
        // livekit only demands an AudioContext on the track to accept a processor; the
        // processor builds its own 48 kHz one.
        context = new AudioContext();
        local = new LocalAudioTrack(raw, raw.getConstraints(), true, context);
        await local.setProcessor(processor);
        if (cancelled) return void (await release());
        offTransmitting = processor.onTransmittingChange(setTransmitting);
        setTransmitting(processor.transmitting());

        await room.localParticipant.publishTrack(local, {
          name: VOICE_TRACK_NAME,
          source: Track.Source.Microphone,
          dtx: true,
          red: true,
          audioPreset: { maxBitrate: VOICE_MAX_BITRATE },
        });
        published = true;
        if (cancelled) return void (await release());
        if (effectiveMicMuted(selfRef.current)) await local.mute();

        sessionRef.current = { local, processor };
        // The device went away (unplugged): the others hear nothing, so say so.
        onEnded = () => {
          void release().then(() => {
            if (!cancelled) setMic({ status: 'error', error: 'O microfone foi desconectado.' });
          });
        };
        raw.addEventListener('ended', onEnded);
        setSessionLive(true);
        setMic({ status: 'on', error: null });
      } catch (err) {
        const publishing = local !== null;
        await release();
        if (!cancelled) {
          setMic({
            status: 'error',
            error: publishing
              ? 'Não foi possível enviar o microfone para a sala.'
              : voiceErrorMessage(err),
          });
        }
      }
    })();

    return () => {
      cancelled = true;
      void release();
      setMic({ status: 'off', error: null });
    };
  }, [room, runMic, captureKey, restartKey]);

  // The track is gone after a full reconnect that did not bring it back, or the server dropped
  // it: start over.
  useEffect(() => {
    const onReconnected = (): void => {
      const session = sessionRef.current;
      if (!session) return;
      const publication = room.localParticipant.getTrackPublication(Track.Source.Microphone);
      if (publication?.track !== session.local) setRestartKey((key) => key + 1);
    };
    const onUnpublished = (publication: LocalTrackPublication): void => {
      const session = sessionRef.current;
      if (!session || publication.track !== session.local) return;
      if (room.state !== ConnectionState.Connected) return;
      queueMicrotask(() => {
        if (sessionRef.current === session && room.state === ConnectionState.Connected) {
          setRestartKey((key) => key + 1);
        }
      });
    };
    room.on(RoomEvent.Reconnected, onReconnected);
    room.on(RoomEvent.LocalTrackUnpublished, onUnpublished);
    return () => {
      room.off(RoomEvent.Reconnected, onReconnected);
      room.off(RoomEvent.LocalTrackUnpublished, onUnpublished);
    };
  }, [room]);

  // Others see a muted track while you are muted or deafened.
  useEffect(() => {
    const session = sessionRef.current;
    if (!sessionLive || !session) return;
    const { local } = session;
    (effMuted ? local.mute() : local.unmute()).catch(() => undefined);
  }, [sessionLive, effMuted]);

  // Live processor settings (volume, sensitivity, mode, PTT, the off / RNNoise / GTCRN switch)
  // never restart the capture.
  const noiseSuppression = settings?.noiseSuppression;
  const inputVolume = settings?.voiceInputVolume;
  const inputMode = settings?.voiceInputMode;
  const sensitivityDb = settings?.voiceSensitivityDb;
  const releaseDelayMs = settings?.pushToTalkReleaseDelayMs;
  useEffect(() => {
    const session = sessionRef.current;
    if (!sessionLive || !session) return;
    if (
      noiseSuppression === undefined ||
      inputVolume === undefined ||
      inputMode === undefined ||
      sensitivityDb === undefined ||
      releaseDelayMs === undefined
    ) {
      return;
    }
    session.processor.update({
      noiseSuppression,
      inputVolume,
      mode: inputMode,
      sensitivityDb,
      pttPressed,
      pttReleaseDelayMs: releaseDelayMs,
    });
  }, [
    sessionLive,
    noiseSuppression,
    inputVolume,
    inputMode,
    sensitivityDb,
    releaseDelayMs,
    pttPressed,
  ]);

  // --- Push-to-talk ----------------------------------------------------------------------

  const pushToTalk = enabled && inputMode === 'push_to_talk';
  const pttKey = settings?.pushToTalkKey ?? null;
  const pttVk = pttKey?.vk ?? null;
  const pttCode = pttKey?.code ?? null;
  const pttLabel = pttKey?.label ?? null;
  useEffect(() => {
    if (!pushToTalk) return;
    if (capabilities().globalPushToTalk) {
      // The main process polls the key state, so it works while another window has focus.
      concord()
        .setPushToTalkActive(true)
        .catch(() => undefined);
      const off = concord().onPushToTalk(setPttPressed);
      return () => {
        off();
        concord()
          .setPushToTalkActive(false)
          .catch(() => undefined);
        setPttPressed(false);
      };
    }
    // Without a global hook (the web client) the key only counts while the window has focus.
    if (pttVk === null || pttCode === null || pttLabel === null) return;
    const key = { vk: pttVk, code: pttCode, label: pttLabel };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (matchesKeyboard(key, event)) setPttPressed(true);
    };
    const onKeyUp = (event: KeyboardEvent): void => {
      if (matchesKeyboard(key, event)) setPttPressed(false);
    };
    const onMouseDown = (event: MouseEvent): void => {
      if (matchesMouse(key, event.button)) setPttPressed(true);
    };
    const onMouseUp = (event: MouseEvent): void => {
      if (matchesMouse(key, event.button)) setPttPressed(false);
    };
    const onBlur = (): void => setPttPressed(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
      setPttPressed(false);
    };
  }, [pushToTalk, pttVk, pttCode, pttLabel]);

  // --- Deafened attribute ------------------------------------------------------------------

  useEffect(() => {
    if (!voiceCapable) return;
    const publish = (): void => {
      if (room.state !== ConnectionState.Connected) return;
      const value = self.deafened ? '1' : '';
      if ((room.localParticipant.attributes[VOICE_DEAFENED_ATTRIBUTE] ?? '') === value) return;
      room.localParticipant
        .setAttributes({ [VOICE_DEAFENED_ATTRIBUTE]: value })
        .catch(() => undefined);
    };
    publish();
    room.on(RoomEvent.Connected, publish);
    room.on(RoomEvent.Reconnected, publish);
    return () => {
      room.off(RoomEvent.Connected, publish);
      room.off(RoomEvent.Reconnected, publish);
    };
  }, [room, voiceCapable, connectionState, self.deafened]);

  // --- Remote voices -----------------------------------------------------------------------

  const playing = useRef(new Map<RemoteAudioTrack, Playing>());
  const boostContext = useRef<SinkContext | null>(null);

  useEffect(() => {
    if (!voiceCapable || !inRoom) return;
    const tracks = playing.current;

    const boostFor = (track: RemoteAudioTrack, entry: Playing, extra: number): void => {
      if (extra <= 0) {
        if (entry.boost) {
          entry.boost.source.disconnect();
          entry.boost.gain.disconnect();
          entry.boost = null;
        }
        return;
      }
      if (!entry.boost) {
        boostContext.current ??= new AudioContext() as SinkContext;
        const audio = boostContext.current;
        const source = audio.createMediaStreamSource(new MediaStream([track.mediaStreamTrack]));
        const gain = audio.createGain();
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(audio.destination);
        entry.boost = { source, gain };
        audio.resume().catch(() => undefined);
      }
      entry.boost.gain.gain.setTargetAtTime(extra, 0, 0.05);
    };

    const gains = (): void => {
      const deafened = selfRef.current.deafened;
      for (const [track, entry] of tracks) {
        const gain = voiceVolumeToGain(
          clampVoiceVolume(volumesRef.current[entry.userId]),
          mutedRef.current.includes(entry.userId) || deafened,
        );
        // An element cannot go above 1: the first 100 % play through it (the part echo
        // cancellation sees), the rest is added on top.
        track.setVolume(Math.min(gain, 1));
        boostFor(track, entry, Math.max(0, gain - 1));
      }
      const audio = boostContext.current;
      if (audio?.setSinkId) audio.setSinkId(outputRef.current ?? '').catch(() => undefined);
    };
    applyGains.current = gains;

    const refresh = (): void => {
      const peers = new Map<string, RemotePeer>();
      const live = new Set<RemoteAudioTrack>();
      for (const participant of room.remoteParticipants.values()) {
        const { identity } = participant;
        if (isAuxiliaryIdentity(identity) || isJamBotIdentity(identity)) continue;
        const peerId = userIdOf(identity);
        let voice = null;
        for (const publication of participant.trackPublications.values()) {
          if (!isVoicePublication(identity, publication.source, publication.trackName)) continue;
          voice = publication;
          // Your own other windows (the phone next to the desktop) would only echo you.
          if (peerId === userId) continue;
          if (!publication.isDesired) publication.setSubscribed(true);
          const track = publication.track;
          if (!(track instanceof RemoteAudioTrack)) continue;
          live.add(track);
          if (!tracks.has(track)) {
            tracks.set(track, { userId: peerId, boost: null });
            // Out of the room's Web Audio mix before the element exists, so it plays by itself.
            track.setAudioContext(undefined);
            track.attach();
          }
        }
        peers.set(identity, {
          identity,
          userId: peerId,
          inVoice: voice !== null,
          speaking: voice !== null && !voice.isMuted && participant.isSpeaking,
          micMuted: voice?.isMuted ?? false,
          deafened: participant.attributes[VOICE_DEAFENED_ATTRIBUTE] === '1',
        });
      }
      for (const [track, entry] of tracks) {
        if (live.has(track)) continue;
        boostFor(track, entry, 0);
        track.detach();
        tracks.delete(track);
      }
      gains();
      setRemote((previous) => (peersEqual(previous, peers) ? previous : peers));
    };

    for (const event of REMOTE_EVENTS) room.on(event, refresh);
    refresh();
    return () => {
      for (const event of REMOTE_EVENTS) room.off(event, refresh);
      applyGains.current = null;
      for (const [track, entry] of tracks) {
        boostFor(track, entry, 0);
        track.detach();
      }
      tracks.clear();
      boostContext.current?.close().catch(() => undefined);
      boostContext.current = null;
      setRemote(NO_PEERS);
    };
  }, [room, voiceCapable, inRoom, userId]);

  // --- Per-person volume and local mute ----------------------------------------------------

  const volumeTimer = useRef<number | null>(null);
  const flushVolumes = useCallback(() => {
    if (volumeTimer.current === null) return;
    window.clearTimeout(volumeTimer.current);
    volumeTimer.current = null;
    persist({ voiceVolumes: { ...volumesRef.current } });
  }, [persist]);
  // Written right away when leaving the room or closing the window.
  useEffect(() => flushVolumes, [flushVolumes]);
  useEffect(() => {
    if (!inRoom) flushVolumes();
  }, [inRoom, flushVolumes]);

  const setVolumeFor = useCallback(
    (person: string, volume: number) => {
      // The gain follows at once (state -> `applyGains`); only the write to disk waits.
      const next = rememberVoiceVolume(volumesRef.current, person, volume);
      volumesRef.current = next;
      setVolumes(next);
      if (volumeTimer.current !== null) window.clearTimeout(volumeTimer.current);
      volumeTimer.current = window.setTimeout(flushVolumes, VOLUME_PERSIST_DELAY_MS);
    },
    [flushVolumes],
  );

  const volumeFor = useCallback((person: string) => clampVoiceVolume(volumes[person]), [volumes]);

  const isLocallyMuted = useCallback((person: string) => mutedUsers.includes(person), [mutedUsers]);

  const toggleLocalMute = useCallback(
    (person: string) => {
      const next = toggleVoiceUserMute(mutedRef.current, person);
      mutedRef.current = next;
      setMutedUsers(next);
      persist({ voiceMutedUsers: next });
    },
    [persist],
  );

  const retry = useCallback(() => setRestartKey((key) => key + 1), []);

  // --- Result ------------------------------------------------------------------------------

  const micOn = mic.status === 'on';
  const peers = useMemo(() => {
    const map = new Map<string, VoicePeer>();
    if (!enabled) return map;
    for (const [identity, peer] of remote) map.set(identity, { ...peer, isLocal: false });
    map.set(selfIdentity, {
      identity: selfIdentity,
      userId,
      isLocal: true,
      inVoice: micOn,
      speaking: micOn && transmitting && !effMuted,
      micMuted: effMuted,
      deafened: self.deafened,
    });
    return map;
  }, [enabled, remote, selfIdentity, userId, micOn, transmitting, effMuted, self.deafened]);

  return {
    enabled,
    status: enabled ? mic.status : 'off',
    error: enabled ? mic.error : null,
    muted: self.muted,
    deafened: self.deafened,
    transmitting: micOn && transmitting && !effMuted,
    toggleMute,
    toggleDeafen,
    peers,
    volumeFor,
    setVolumeFor,
    isLocallyMuted,
    toggleLocalMute,
    retry,
  };
}
