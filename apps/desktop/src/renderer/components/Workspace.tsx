import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_STREAM_QUALITY,
  JAM_BOT_IDENTITY,
  roomLabel,
  streamQualityOf,
  type JamItem,
  type RoomId,
  type UserInfo,
} from '@concord/shared';
import {
  ParticipantEvent,
  Track,
  type LocalTrackPublication,
  type LocalVideoTrack,
} from 'livekit-client';
import type { JamUploadStatus, PopoutState, VideoEncoderPreference } from '../../preload/api';
import type { BroadcastSwitchRequest } from '../hooks/useBroadcast';
import {
  useBroadcast,
  type BroadcastEndReason,
  type BroadcastRequest,
} from '../hooks/useBroadcast';
import { useCamera, type CameraEndReason } from '../hooks/useCamera';
import { useFullscreen } from '../hooks/useFullscreen';
import { useHotkeys } from '../hooks/useHotkeys';
import { useJam, useJamUploads } from '../hooks/useJam';
import { useJamRecent } from '../hooks/useJamRecent';
import { useJamStartedSound } from '../hooks/useJamStartedSound';
import { useLiveStartedSound } from '../hooks/useLiveStartedSound';
import { useJamMediaSession } from '../hooks/useJamMediaSession';
import { useMusicListening } from '../hooks/useMusicListening';
import { usePublishStats } from '../hooks/usePublishStats';
import { useRoomSounds } from '../hooks/useRoomSounds';
import { useServerPing } from '../hooks/useServerPing';
import { useNavigate } from '../hooks/useNavigate';
import { usePresence } from '../hooks/usePresence';
import { useRemoteMusic } from '../hooks/useRemoteMusic';
import { useRemoteStreams } from '../hooks/useRemoteStreams';
import { useRoom } from '../hooks/useRoom';
import { useRooms } from '../hooks/useRooms';
import { useSettings } from '../hooks/useSettings';
import { useVoice } from '../hooks/useVoice';
import { useStreamAudio } from '../hooks/useStreamAudio';
import { useStreamToggle } from '../hooks/useStreamToggle';
import { useSubscriptions } from '../hooks/useSubscriptions';
import { useToast } from '../hooks/useToast';
import { useViewerSounds } from '../hooks/useViewerSounds';
import { useWatchedLiveEndedSound } from '../hooks/useWatchedLiveEndedSound';
import { usePublishWatching, useViewers } from '../hooks/useViewers';
import { capabilities, isWeb, selfIdentity } from '../lib/capabilities';
import { DEFAULT_SHORTCUT } from '../lib/constants';
import { installEncoderPreference, setEncoderPreference } from '../lib/encoderPreference';
import { formatShortcut } from '../lib/format';
import {
  jamAddedMessage,
  jamArtworkSrc,
  jamListenable,
  jamPerson,
  jamRoomIdle,
  jamsElsewhere,
  jamUploadErrorMessage,
} from '../lib/jam';
import { JAM_RECENT_REFRESH_MS, jamRecentButtonShown } from '../lib/jamRecent';
import { watchingWithMusic } from '../lib/musicListening';
import { requestNativePip } from '../lib/nativePip';
import { knownParticipants, presenceProfiles, withPresenceProfiles } from '../lib/presence';
import { getPlatform, concord, toErrorMessage, type Settings } from '../lib/concord';
import { computeStageLayout } from '../lib/stageLayout';
import { cameraKey, isCameraKey, musicKey, parseStreamKey } from '../lib/streamKey';
import { playTransmissionEnded, playTransmissionStarted } from '../lib/transmissionSounds';
import { resolveViewers, type Viewer } from '../lib/viewers';
import { AppShell } from './AppShell';
import { BottomBar } from './BottomBar';
import { ConnectionBanner } from './ConnectionBanner';
import { UpdateBanner } from './UpdateBanner';
import { Header, type WindowMode } from './Header';
import { Sidebar, SidebarBrand } from './Sidebar';
import { Stage, type StatsRequest } from './Stage';
import { RoomStatusPanel } from './RoomStatusPanel';
import { UserPanel } from './UserPanel';
import { JamSearchModal } from './jam/JamSearchModal';
import { type MusicCardItem } from './music/MusicCard';
import { MusicDrawer, type MusicDrawerJam } from './music/MusicDrawer';
import { SourcePicker } from './picker/SourcePicker';
import { SettingsView, type SettingsSectionId } from './settings/SettingsView';
import { StatsPanel, type StatsTarget } from './stats/StatsPanel';

interface WorkspaceProps {
  user: UserInfo;
  onRekey(): void;
  /** Changes the display name (null = Discord name); rejects with a pt-BR message. */
  onSetNickname(nickname: string | null): Promise<UserInfo>;
  /** The window title: the current room's label, null outside a room. */
  onTitleChange?(title: string | null): void;
}

const END_MESSAGES: Record<BroadcastEndReason, string | null> = {
  user: null,
  ended: 'A janela compartilhada foi fechada. Transmissão encerrada.',
  disconnected: 'Transmissão encerrada: a conexão com a sala caiu.',
};

const CAMERA_END_MESSAGES: Record<CameraEndReason, string> = {
  ended: 'A câmera foi desconectada. Câmera desligada.',
  disconnected: 'Câmera desligada: a conexão com a sala caiu.',
};

const CPU_MESSAGE =
  'Seu PC está sem CPU para codificar a transmissão. Se travar, baixe a resolução em Trocar fonte.';

/** The webcam's encoder aims at 30 fps (`useCamera`). */
const CAMERA_TARGET_FPS = 30;

const NO_VIEWERS: readonly Viewer[] = [];
const NO_MUSIC_CARDS: readonly MusicCardItem[] = [];

const CLOSED_POPOUT: PopoutState = { open: false, target: null };

/**
 * Whether the pop-out window is open and which live it shows (main stops showing that one).
 * Always closed on a client without the window (the web).
 */
function usePopoutState(): PopoutState {
  const [state, setState] = useState<PopoutState>(CLOSED_POPOUT);
  useEffect(() => {
    if (!capabilities().popout) return;
    let active = true;
    let changed = false;
    const unsubscribe = concord().onPopoutStateChanged((next) => {
      changed = true;
      if (active) setState(next);
    });
    concord()
      .getPopoutState()
      .then(
        (initial) => {
          // A change event that arrived first is newer than this snapshot.
          if (active && !changed) setState(initial);
        },
        () => undefined,
      );
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  return state;
}

/** Whether the cameras' picture-in-picture window is open (never on the web). */
function usePipOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!capabilities().pip) return;
    let active = true;
    let changed = false;
    const unsubscribe = concord().onPipStateChanged((next) => {
      changed = true;
      if (active) setOpen(next.open);
    });
    concord()
      .getPipState()
      .then(
        (initial) => {
          if (active && !changed) setOpen(initial.open);
        },
        () => undefined,
      );
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  return open;
}

/**
 * The browser blocked playback until a tap (phones): the strip's button unlocks every stream and
 * the Jam at once. Harmless on the desktop, where playback is never blocked.
 */
function AudioUnlockBanner({ onEnable }: { onEnable(): void }) {
  return (
    <div className="banner banner--update" role="status">
      <span>O som fica bloqueado até você tocar na tela.</span>
      <button type="button" className="btn btn--sm" onClick={onEnable}>
        Toque para ativar o som
      </button>
    </div>
  );
}

/** The main UI once a session exists: wires presence, rooms, settings, media and main's requests. */
export function Workspace({ user, onRekey, onSetNickname, onTitleChange }: WorkspaceProps) {
  const toast = useToast();
  // What this client can do (fixed for its lifetime): the web hides the desktop-only parts.
  const can = capabilities();
  // Your LiveKit identity: the user id on the desktop, `<id>~web` in the browser. Everything that
  // compares you with participants, stream keys or viewers uses it; profile things keep `user.id`.
  const selfId = useMemo(() => selfIdentity(user.id), [user.id]);
  const { settings, error: settingsError, update } = useSettings();
  const { snapshot, status } = usePresence();
  const rooms = useRooms(snapshot, status);
  const {
    room,
    currentRoom,
    connectionState,
    error,
    focusedKey,
    watchedKeys,
    silencedKeys,
    audioPlayback,
    join,
    leave,
    watch,
    unwatch,
    focus,
    showGrid,
    unmuteInGrid,
    syncLive,
    startAudio,
  } = useRoom();
  const voice = useVoice({
    room,
    connectionState,
    settings,
    update,
    selfIdentity: selfId,
    userId: user.id,
  });
  const streams = useRemoteStreams(room);
  const connected = connectionState === 'connected';
  const ping = useServerPing(currentRoom !== null);
  const popout = usePopoutState();
  const pipOpen = usePipOpen();
  // Only what the user chose is on the stage: the stream in destaque, if it is (still) published.
  const focusedLiveKey = streams.some((stream) => stream.key === focusedKey) ? focusedKey : null;
  // Watched webcams that are published, in watch order: what the picture-in-picture shows.
  const watchedCameraKeys = useMemo(() => {
    const live = new Set(streams.map((stream) => stream.key));
    return watchedKeys.filter((key) => isCameraKey(key) && live.has(key));
  }, [streams, watchedKeys]);
  // Streams another window shows stay watched (your `concord.watching` lists them) but are
  // neither subscribed nor rendered here: the live in the pop-out, the cameras in the PiP.
  const popoutKey =
    popout.open && popout.target && popout.target.room === currentRoom
      ? popout.target.participantId
      : null;
  const elsewhereKeys = useMemo(() => {
    const keys = pipOpen ? [...watchedCameraKeys] : [];
    if (popoutKey) keys.unshift(popoutKey);
    return keys;
  }, [pipOpen, watchedCameraKeys, popoutKey]);
  useSubscriptions(streams, focusedLiveKey, connected, watchedKeys, elsewhereKeys);
  // A watched stream that ended (stopped streaming, camera off, left the room) leaves the watched
  // list. Only while connected: during a reconnect livekit briefly drops every participant.
  useEffect(() => {
    if (connected) syncLive(streams.map((stream) => stream.key));
  }, [connected, streams, syncLive]);
  // A live you watch went off the air: the same chime the streamer hears when stopping.
  useWatchedLiveEndedSound(streams, watchedKeys, currentRoom, connected);
  // Who watches what: you publish your watched streams (and the Jam while you listen, below),
  // everyone's attributes give the viewers.
  const viewerIds = useViewers(room);
  // Volume is remembered per participant for their screen share: a webcam (no audio) must not
  // reach it.
  const screenStreams = useMemo(
    () => streams.filter((stream) => stream.kind === 'screen'),
    [streams],
  );
  const audio = useStreamAudio({
    room,
    connectionState,
    streams: screenStreams,
    outputDeviceId: settings?.audioOutputDeviceId ?? null,
    silenced: silencedKeys,
    onUnsilence: unmuteInGrid,
  });
  const { fullscreen, setFullscreen } = useFullscreen();
  const { target, consume } = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Section Settings opens on (Conta from the gear and the user panel, Câmera from the camera). */
  const [settingsSection, setSettingsSection] = useState<SettingsSectionId>('conta');
  /** Opened from the user panel: land on Conta with the display-name field focused. */
  const [editProfile, setEditProfile] = useState(false);
  /** Source picker: 'start' a broadcast, or 'switch' what is shared while live. */
  const [picker, setPicker] = useState<'start' | 'switch' | null>(null);
  const pickerOpen = picker !== null;
  /** "Estatísticas da transmissão": what the panel in the stage's corner shows. */
  const [statsRequest, setStatsRequest] = useState<StatsRequest | null>(null);

  const onCameraEnded = useCallback(
    (reason: CameraEndReason) => {
      toast.show(CAMERA_END_MESSAGES[reason], { tone: 'info', durationMs: 6000 });
    },
    [toast],
  );
  const camera = useCamera({ room, codec: settings?.codec ?? 'h264', onEnded: onCameraEnded });
  // The hook's functions are stable; the object around them is not.
  const { start: startCamera, switchDevice: switchCameraDevice, stop: stopCameraTrack } = camera;
  const cameraActive = camera.state.status === 'on' || camera.state.status === 'starting';

  // Switching rooms ends this room's webcam: turn it off first, so it is not reported as lost.
  const enterRoom = useCallback(
    async (roomId: RoomId, watchKey: string | null = null): Promise<boolean> => {
      if (roomId !== currentRoom && cameraActive) await stopCameraTrack().catch(() => undefined);
      return join(roomId, watchKey);
    },
    [stopCameraTrack, cameraActive, currentRoom, join],
  );

  const onBroadcastWarning = useCallback(
    (message: string, tone: 'info' | 'error') => toast.show(message, { tone, durationMs: 7000 }),
    [toast],
  );

  const onBroadcastEnded = useCallback(
    (reason: BroadcastEndReason) => {
      const message = END_MESSAGES[reason];
      if (message) toast.show(message, { tone: 'info', durationMs: 6000 });
    },
    [toast],
  );
  const broadcast = useBroadcast({
    room,
    currentRoom,
    codec: settings?.codec ?? 'h264',
    join: enterRoom,
    onEnded: onBroadcastEnded,
    onWarning: onBroadcastWarning,
  });
  const streaming = broadcast.state.status === 'live' || broadcast.state.status === 'starting';
  const wasStreaming = useRef(false);
  useEffect(() => {
    const active = broadcast.state.status === 'live' || broadcast.state.status === 'starting';
    if (wasStreaming.current && !active && broadcast.state.status === 'idle') {
      playTransmissionEnded();
    }
    wasStreaming.current = active;
  }, [broadcast.state.status]);

  // The encoder cannot keep up (livekit's CPU limitation event): one notice per live.
  const cpuWarned = useRef(false);
  useEffect(() => {
    if (broadcast.state.status === 'starting') cpuWarned.current = false;
  }, [broadcast.state.status]);
  useEffect(() => {
    const local = room.localParticipant;
    const onCpuConstrained = (_track: LocalVideoTrack, publication: LocalTrackPublication) => {
      if (publication.source !== Track.Source.ScreenShare || cpuWarned.current) return;
      cpuWarned.current = true;
      toast.show(CPU_MESSAGE, { tone: 'info', durationMs: 10000 });
    };
    local.on(ParticipantEvent.LocalTrackCpuConstrained, onCpuConstrained);
    return () => {
      local.off(ParticipantEvent.LocalTrackCpuConstrained, onCpuConstrained);
    };
  }, [room, toast]);

  // Sender-side statistics of your screen share and webcam (panel + published summary).
  const localScreenTrack =
    broadcast.state.status === 'live'
      ? (room.localParticipant.getTrackPublication(Track.Source.ScreenShare)?.videoTrack ?? null)
      : null;
  const screenTargetFps =
    broadcast.state.status === 'live' ? streamQualityOf(broadcast.state.quality).fps : 30;
  const localCameraTrack = camera.state.status === 'on' ? camera.state.localTrack : null;
  const statsSources = useMemo(
    () => ({ screen: localScreenTrack, screenTargetFps, camera: localCameraTrack }),
    [localScreenTrack, screenTargetFps, localCameraTrack],
  );
  const publishStats = usePublishStats(room, connected, statsSources);

  // Navigation requests from main (tray, dev --room): enter the room; a target with a participant
  // is an explicit choice to watch that live, so it is watched and put in destaque.
  useEffect(() => {
    if (!target) return;
    consume();
    void enterRoom(target.room, target.participantId ?? null);
  }, [target, consume, enterRoom]);

  // Chime when someone else goes live in this room (Settings → Sons mutes rooms/people).
  const liveSoundContext = useMemo(
    () => ({
      currentRoom,
      connected,
      selfId,
      mutedRooms: settings?.mutedRooms ?? [],
      mutedUsers: settings?.mutedUsers ?? [],
    }),
    [currentRoom, connected, selfId, settings?.mutedRooms, settings?.mutedUsers],
  );
  useLiveStartedSound(liveSoundContext);
  // Its own chime when a Jam starts here (its own switch, the same muted rooms and people).
  const musicSoundContext = useMemo(
    () => ({ ...liveSoundContext, enabled: settings?.musicSounds ?? true }),
    [liveSoundContext, settings?.musicSounds],
  );

  // Voice-channel style chimes: people (you included) entering or leaving your room.
  useRoomSounds({
    currentRoom,
    connectionState,
    selfId,
    enabled: settings?.roomSounds ?? true,
  });

  // Chime when someone starts or stops watching your live or a live you watch (Settings → Sons).
  // Screen shares only (a webcam has no viewer chimes), and only lives still on the air: when
  // one ends, its viewers stop watching without leaving.
  const involvedLiveIds = useMemo(() => {
    const live = new Set(screenStreams.map((stream) => stream.key));
    const watchedLive = watchedKeys.filter((key) => live.has(key));
    return broadcast.state.status === 'live' ? [selfId, ...watchedLive] : watchedLive;
  }, [screenStreams, broadcast.state.status, selfId, watchedKeys]);
  useViewerSounds({
    viewers: viewerIds,
    currentRoom,
    connected,
    involvedLiveIds,
    selfId,
    enabled: settings?.viewerSounds ?? true,
  });

  const saveSettings = useCallback(
    (patch: Partial<Settings>) => {
      update(patch).catch((err: unknown) => {
        toast.show(toErrorMessage(err, 'Não foi possível salvar as configurações.'), {
          tone: 'error',
        });
      });
    },
    [update, toast],
  );

  // Undefined until the settings load: the shell then applies the saved value without sliding.
  const sidebarSetting = settings?.sidebarCollapsed;
  const sidebarCollapsed = sidebarSetting ?? false;
  const toggleSidebar = useCallback(
    () => saveSettings({ sidebarCollapsed: !sidebarCollapsed }),
    [saveSettings, sidebarCollapsed],
  );

  // GPU or CPU for the lives and the webcam: applied to every new video sender of this window,
  // right away (a live started just after the choice uses it, before the setting round-trips).
  useEffect(() => installEncoderPreference(), []);
  const videoEncoder = settings?.videoEncoder ?? 'cpu';
  useEffect(() => setEncoderPreference(videoEncoder), [videoEncoder]);
  const chooseEncoder = useCallback(
    (encoder: VideoEncoderPreference) => {
      setEncoderPreference(encoder);
      saveSettings({ videoEncoder: encoder });
    },
    [saveSettings],
  );

  const participants = useMemo(() => knownParticipants(snapshot), [snapshot]);
  // LiveKit names are fixed when the token is issued; presence follows nickname/avatar changes.
  const profiles = useMemo(() => presenceProfiles(snapshot), [snapshot]);
  const stageStreams = useMemo(() => withPresenceProfiles(streams, profiles), [streams, profiles]);

  // The Jam: every room's queue (from main, next to presence), what this app is sending, and the
  // room's Jam staying listened to between songs (`jamListenable`).
  const jam = useJam();
  const onJamUploadError = useCallback(
    (status: JamUploadStatus) => {
      toast.show(jamUploadErrorMessage(status), { tone: 'error', durationMs: 8000 });
    },
    [toast],
  );
  const { uploads: jamUploads, noteAdded: noteJamAdded } = useJamUploads(onJamUploadError);
  const currentJam =
    jam.available && connected && currentRoom ? (jam.rooms[currentRoom] ?? null) : null;
  const jamSticky = useMemo(
    () => jamListenable(jam.available, jam.rooms, currentRoom, connected),
    [jam.available, jam.rooms, currentRoom, connected],
  );

  // Listening to the Jam, on demand: its track in this room (livekit), the Jams elsewhere (the jam
  // state), what you listen to (published as `@jam#music` next to the watched streams, so
  // everyone sees you among its listeners).
  const roomMusic = useRemoteMusic(room);
  const listening = useMusicListening({
    currentRoom,
    connected,
    music: roomMusic,
    sticky: jamSticky,
    join: enterRoom,
    startAudio,
    directAudio: isWeb(),
  });
  const listeningJam = listening.listening.includes(JAM_BOT_IDENTITY);
  // On the phone: the lock screen shows (and controls) the Jam, and the page keeps playing it.
  useJamMediaSession(isWeb() && listeningJam, currentRoom, currentJam);
  // The room's Jam as a stage card ("Ouvir" / "Parar de ouvir"), like the lives' cards (never as
  // a person).
  const musicCards = useMemo<readonly MusicCardItem[]>(() => {
    if (!currentJam) return NO_MUSIC_CARDS;
    const track = currentJam.current?.item.track ?? null;
    return [
      {
        participantId: JAM_BOT_IDENTITY,
        artUrl: jamArtworkSrc(track?.artworkUrl),
        title: track?.title || 'Preparando a primeira música…',
        artists: track?.artists || null,
        listening: listeningJam,
      },
    ];
  }, [currentJam, listeningJam]);
  const publishedWatching = useMemo(
    () => watchingWithMusic(watchedKeys, listening.listening),
    [watchedKeys, listening.listening],
  );
  usePublishWatching(room, connected, publishedWatching);
  const jamCount = Object.keys(jam.rooms).length;
  const [musicOpen, setMusicOpen] = useState(false);
  // The drawer closes when the last Jam ends (the rooms' music buttons are gone with it).
  if (musicOpen && jamCount === 0) setMusicOpen(false);
  const toggleMusic = useCallback(() => setMusicOpen((open) => !open), []);
  const openMusic = useCallback(() => setMusicOpen(true), []);
  const closeMusic = useCallback(() => setMusicOpen(false), []);
  const selfProfile = useMemo(
    () => ({ id: user.id, name: user.displayName, avatarUrl: user.avatarUrl ?? null }),
    [user.id, user.displayName, user.avatarUrl],
  );

  // A Jam starting in your room rings (Settings → Sons: its switch, the muted rooms and people).
  useJamStartedSound(musicSoundContext);

  // "Música" (bottom bar, drawer): the Jam's search dialog, for the room you are in. It closes
  // when you leave that room or the Jam goes away. Opened from the drawer, the drawer stays open
  // behind it (with the new song once it closes).
  const [jamSearchRoom, setJamSearchRoom] = useState<RoomId | null>(null);
  if (jamSearchRoom !== null && (!jam.available || jamSearchRoom !== currentRoom)) {
    setJamSearchRoom(null);
  }
  const openJamSearch = useCallback(() => {
    if (!currentRoom || !connected) return;
    setJamSearchRoom(currentRoom);
  }, [currentRoom, connected]);
  const closeJamSearch = useCallback(() => setJamSearchRoom(null), []);
  const openJamQueue = useCallback(() => {
    setJamSearchRoom(null);
    setMusicOpen(true);
  }, []);
  const { listenIn } = listening;
  // The answer may come after the dialog closed: it only listens if you are still connected to
  // that room (`listenIn` would enter it again otherwise).
  const latestRoom = useRef<RoomId | null>(null);
  useEffect(() => {
    latestRoom.current = connected ? currentRoom : null;
  }, [connected, currentRoom]);
  // A song added from the dialog: a short notice, and the Jam starts playing for whoever chose it.
  // One the server already had never shows "Baixando…".
  const onJamAdded = useCallback(
    (roomId: RoomId, item: JamItem, roomWasIdle: boolean) => {
      noteJamAdded(roomId, item);
      setJamSearchRoom((open) => (open === roomId ? null : open));
      toast.show(jamAddedMessage(item.track.title, roomWasIdle), { tone: 'success' });
      if (!listeningJam && latestRoom.current === roomId) listenIn(roomId, JAM_BOT_IDENTITY);
    },
    [noteJamAdded, toast, listeningJam, listenIn],
  );
  // "Recentes" in the drawer (your room's Jam): the songs the server still has, asked when the
  // drawer opens, every 30 s while it stays open and after each add. Its column closes with the
  // drawer, outside the room, or when no song is left.
  const recentJam = useJamRecent(musicOpen && currentJam !== null, JAM_RECENT_REFRESH_MS);
  const [recentOpen, setRecentOpen] = useState(false);
  const recentAvailable = jamRecentButtonShown(
    musicOpen,
    currentJam !== null,
    recentJam.tracks.length,
  );
  if (recentOpen && !recentAvailable) setRecentOpen(false);
  const toggleRecent = useCallback(() => setRecentOpen((open) => !open), []);
  const closeRecent = useCallback(() => setRecentOpen(false), []);
  const { refresh: refreshRecent } = recentJam;
  // "+" on a recent song: added like a search result (toast, listening), a refusal as a toast.
  const addRecent = useCallback(
    (videoId: string): Promise<void> => {
      if (!connected || !currentRoom) return Promise.resolve();
      const roomId = currentRoom;
      const roomWasIdle = jamRoomIdle(jam.rooms[roomId]);
      return Promise.resolve()
        .then(() => concord().addToJam(roomId, videoId))
        .then(
          (item) => onJamAdded(roomId, item, roomWasIdle),
          (err: unknown) => {
            toast.show(toErrorMessage(err, 'Não foi possível adicionar a música.'), {
              tone: 'error',
            });
          },
        )
        .finally(refreshRecent);
    },
    [connected, currentRoom, jam.rooms, onJamAdded, toast, refreshRecent],
  );
  const jamPersonOf = useCallback(
    (id: string) => jamPerson(id, profiles, selfProfile),
    [profiles, selfProfile],
  );
  const jamElsewhere = useMemo(
    () => jamsElsewhere(jam.rooms, rooms, currentRoom, connected),
    [jam.rooms, rooms, currentRoom, connected],
  );
  // Viewers by stream key (your camera's viewers are under `cameraKey(selfId)`, the Jam's
  // listeners under `musicKey(JAM_BOT_IDENTITY)`).
  const viewers = useMemo(() => {
    const livekitName = (id: string): string | undefined =>
      room.getParticipantByIdentity(id)?.name || undefined;
    const resolved = new Map<string, Viewer[]>();
    for (const [liveId, ids] of viewerIds) {
      resolved.set(liveId, resolveViewers(ids, profiles, livekitName));
    }
    return resolved;
  }, [viewerIds, profiles, room]);
  // Who listens to the room's Jam (you included): overlapped avatars, like a live's viewers.
  const jamListeners = viewers.get(musicKey(JAM_BOT_IDENTITY)) ?? NO_VIEWERS;
  // The Jam in the music drawer: your room's (controls) and the others' ("Entrar e ouvir").
  const drawerJam = useMemo<MusicDrawerJam | null>(
    () =>
      jam.available
        ? {
            room: connected ? currentRoom : null,
            state: currentJam,
            elsewhere: jamElsewhere,
            clockOffsetMs: jam.clockOffsetMs,
            person: jamPersonOf,
            uploads: jamUploads,
            listeners: jamListeners,
            onOpenSearch: openJamSearch,
            recent: {
              tracks: recentJam.tracks,
              open: recentOpen,
              onToggle: toggleRecent,
              onClose: closeRecent,
              onAdd: addRecent,
            },
          }
        : null,
    [
      jam.available,
      jam.clockOffsetMs,
      connected,
      currentRoom,
      currentJam,
      jamElsewhere,
      jamPersonOf,
      jamUploads,
      jamListeners,
      openJamSearch,
      recentJam.tracks,
      recentOpen,
      toggleRecent,
      closeRecent,
      addRecent,
    ],
  );
  const platform = getPlatform();
  const shortcutLabel = formatShortcut(settings?.shortcut ?? DEFAULT_SHORTCUT, platform);

  const layout = useMemo(
    () =>
      computeStageLayout({
        liveKeys: streams.map((stream) => stream.key),
        watchedKeys,
        focusedKey: focusedLiveKey,
        elsewhereKeys,
        localScreen: broadcast.state.status === 'live',
        localCamera: camera.state.status === 'on',
        fullscreen,
        canStream: can.screenShare,
      }),
    [
      streams,
      watchedKeys,
      focusedLiveKey,
      elsewhereKeys,
      broadcast.state.status,
      camera.state.status,
      fullscreen,
      can.screenShare,
    ],
  );
  // The stream big on the stage and playing here: M mutes it, the header pops it out.
  const effectiveStream = layout.effectiveFocus
    ? (stageStreams.find((stream) => stream.key === layout.effectiveFocus) ?? null)
    : null;
  const effectiveScreen = effectiveStream?.kind === 'screen' ? effectiveStream : null;

  // The statistics panel follows its target and closes when it goes away (live ended, camera
  // off, stream moved to another window or no longer watched).
  let statsTarget: StatsTarget | null = null;
  if (statsRequest?.kind === 'local') {
    if (statsRequest.source === 'screen' && broadcast.state.status === 'live') {
      statsTarget = {
        kind: 'local',
        source: 'screen',
        name: `Sua tela: ${broadcast.state.sourceName}`,
        stats: publishStats.screen,
        targetFps: screenTargetFps,
      };
    } else if (statsRequest.source === 'camera' && camera.state.status === 'on') {
      statsTarget = {
        kind: 'local',
        source: 'camera',
        name: 'Sua câmera',
        stats: publishStats.camera,
        targetFps: CAMERA_TARGET_FPS,
      };
    }
  } else if (statsRequest?.kind === 'remote') {
    const { key } = statsRequest;
    const stream = stageStreams.find((candidate) => candidate.key === key);
    if (stream && watchedKeys.includes(key) && !elsewhereKeys.includes(key)) {
      statsTarget = { kind: 'remote', stream };
    }
  }
  if (statsRequest !== null && statsTarget === null) setStatsRequest(null);
  const closeStats = useCallback(() => setStatsRequest(null), []);

  const openSettingsOn = useCallback((section: SettingsSectionId, profile = false) => {
    setSettingsSection(section);
    setEditProfile(profile);
    setSettingsOpen(true);
  }, []);
  const openSettings = useCallback(() => openSettingsOn('conta'), [openSettingsOn]);
  const openProfile = useCallback(() => openSettingsOn('conta', true), [openSettingsOn]);
  const openCameraSettings = useCallback(() => openSettingsOn('camera'), [openSettingsOn]);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  useEffect(() => concord().onOpenSettings(openSettings), [openSettings]);

  const openPickerAs = useCallback(
    (mode: 'start' | 'switch') => {
      // Nothing to pick from on a client without screen sharing (the web).
      if (!can.screenShare) return;
      if (!settings) {
        toast.show('Aguarde as configurações carregarem.');
        return;
      }
      setSettingsOpen(false);
      setPicker(mode);
    },
    [can.screenShare, settings, toast],
  );
  const openPicker = useCallback(() => openPickerAs('start'), [openPickerAs]);
  const openSwitchPicker = useCallback(() => openPickerAs('switch'), [openPickerAs]);
  const closePicker = useCallback(() => setPicker(null), []);

  const stopBroadcast = useCallback(() => {
    broadcast.stop().catch((err: unknown) => {
      toast.show(toErrorMessage(err, 'Não foi possível parar a transmissão.'), { tone: 'error' });
    });
  }, [broadcast, toast]);

  const startBroadcast = useCallback(
    (request: BroadcastRequest) => {
      broadcast.start(request).then(
        () => {
          setPicker(null);
          playTransmissionStarted();
          toast.show(`Você está ao vivo em ${roomLabel(request.room)}.`, { tone: 'success' });
        },
        (err: unknown) => {
          toast.show(toErrorMessage(err, 'Não foi possível iniciar a transmissão.'), {
            tone: 'error',
            durationMs: 7000,
          });
        },
      );
    },
    [broadcast, toast],
  );

  const switchSource = useCallback(
    (request: BroadcastSwitchRequest) => {
      broadcast.switchSource(request).then(
        () => {
          setPicker(null);
          toast.show(`Agora transmitindo: ${request.sourceName}`, { tone: 'success' });
        },
        (err: unknown) => {
          // The previous source is still live; the picker stays open to try another one.
          toast.show(toErrorMessage(err, 'Não foi possível trocar a fonte.'), {
            tone: 'error',
            durationMs: 7000,
          });
        },
      );
    },
    [broadcast, toast],
  );

  const stopCamera = useCallback(() => {
    stopCameraTrack().catch((err: unknown) => {
      toast.show(toErrorMessage(err, 'Não foi possível desligar a câmera.'), { tone: 'error' });
    });
  }, [stopCameraTrack, toast]);

  const cameraStopping = camera.state.status === 'stopping';
  const toggleCamera = useCallback(() => {
    if (cameraStopping) return;
    if (cameraActive) {
      stopCamera();
      return;
    }
    if (!currentRoom || !connected) return;
    startCamera(currentRoom, settings?.cameraDeviceId ?? null).catch((err: unknown) => {
      toast.show(toErrorMessage(err, 'Não foi possível ligar a câmera.'), {
        tone: 'error',
        durationMs: 7000,
      });
    });
  }, [
    cameraStopping,
    cameraActive,
    stopCamera,
    startCamera,
    currentRoom,
    connected,
    settings?.cameraDeviceId,
    toast,
  ]);

  // A device picked in the bottom bar's list (or in Settings → Câmera) is remembered; the effect
  // below switches the camera live when it is on.
  const pickCamera = useCallback(
    (deviceId: string | null) => saveSettings({ cameraDeviceId: deviceId }),
    [saveSettings],
  );
  const wantedCameraId = settings?.cameraDeviceId ?? null;
  const cameraDeviceId = camera.state.status === 'on' ? camera.state.deviceId : undefined;
  // Each wanted device is tried once while on (a failed switch keeps the old one, no retry loop).
  const cameraSwitchTried = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (cameraDeviceId === undefined || !settings) {
      cameraSwitchTried.current = undefined;
      return;
    }
    if (cameraDeviceId === wantedCameraId || cameraSwitchTried.current === wantedCameraId) return;
    cameraSwitchTried.current = wantedCameraId;
    switchCameraDevice(wantedCameraId).catch((err: unknown) => {
      toast.show(toErrorMessage(err, 'Não foi possível trocar de câmera.'), {
        tone: 'error',
        durationMs: 7000,
      });
    });
  }, [switchCameraDevice, cameraDeviceId, wantedCameraId, settings, toast]);

  // The browser's own picture-in-picture (web client): the tile's video of one stream. Stands in
  // for both desktop windows where they do not exist.
  const openNativePip = useCallback(
    (key: string) => {
      requestNativePip(key).catch((err: unknown) => {
        toast.show(toErrorMessage(err, 'Não foi possível abrir o picture-in-picture.'), {
          tone: 'error',
        });
      });
    },
    [toast],
  );
  // What the header's "another window" button and the tiles' do here.
  const windowMode: WindowMode =
    can.popout || can.pip ? 'desktop' : can.nativeVideoPip ? 'native' : 'none';

  // Cameras' picture-in-picture: opened from a camera's menu, kept in sync with the watched
  // cameras while connected (never while reconnecting: streams briefly vanish), closed when
  // leaving or switching rooms.
  const pipRoom = useRef<RoomId | null>(null);
  const pipSent = useRef<string | null>(null);
  // Participant ids never contain a comma (`^[a-z0-9][a-z0-9_-]{1,31}$`, plus `~web`).
  const pipIds = watchedCameraKeys.map((key) => parseStreamKey(key).participantId).join(',');
  const firstWatchedCamera = watchedCameraKeys[0] ?? null;
  const openPip = useCallback(() => {
    if (!can.pip) {
      // Without the window: the browser's picture-in-picture of the camera in destaque, else of
      // the first camera watched.
      const key = effectiveStream?.kind === 'camera' ? effectiveStream.key : firstWatchedCamera;
      if (can.nativeVideoPip && key) openNativePip(key);
      return;
    }
    if (!currentRoom || !pipIds) return;
    pipRoom.current = currentRoom;
    pipSent.current = pipIds;
    concord()
      .openPip({ room: currentRoom, participantIds: pipIds.split(',') })
      .catch((err: unknown) => {
        toast.show(toErrorMessage(err, 'Não foi possível abrir o picture-in-picture.'), {
          tone: 'error',
        });
      });
  }, [
    can.pip,
    can.nativeVideoPip,
    effectiveStream,
    firstWatchedCamera,
    openNativePip,
    currentRoom,
    pipIds,
    toast,
  ]);
  const closePip = useCallback(() => {
    if (!can.pip) return;
    concord()
      .closePip()
      .catch(() => undefined);
  }, [can.pip]);
  useEffect(() => {
    if (pipOpen && pipRoom.current !== currentRoom) closePip();
  }, [pipOpen, currentRoom, closePip]);
  useEffect(() => {
    if (!pipOpen) {
      pipSent.current = null;
      return;
    }
    if (connectionState !== 'connected' || !currentRoom || pipRoom.current !== currentRoom) return;
    if (pipSent.current === pipIds) return;
    pipSent.current = pipIds;
    // An empty list closes it (the last watched camera stopped or was unwatched).
    concord()
      .updatePip({ room: currentRoom, participantIds: pipIds ? pipIds.split(',') : [] })
      .catch(() => undefined);
  }, [pipOpen, connectionState, currentRoom, pipIds]);

  // Leaving while live stops the broadcast and the camera first (no "a conexão caiu" notice for a
  // choice); the picture-in-picture closes with the room.
  const leaveRoom = useCallback(async () => {
    const status = broadcast.state.status;
    if (status === 'live' || status === 'starting') await broadcast.stop().catch(() => undefined);
    if (cameraActive) await stopCameraTrack().catch(() => undefined);
    closePip();
    await leave();
  }, [broadcast, stopCameraTrack, cameraActive, closePip, leave]);

  // Global shortcut / tray "Transmitir…" keep meaning start/stop.
  useStreamToggle({ streaming, onStart: openPicker, onStop: stopBroadcast });

  useEffect(() => {
    const title = currentRoom ? roomLabel(currentRoom) : null;
    onTitleChange?.(title);
    document.title = title ? `${title} - Concord` : 'Concord';
    return () => onTitleChange?.(null);
  }, [currentRoom, onTitleChange]);

  const changeFullscreen = useCallback(
    (enabled: boolean) => {
      setFullscreen(enabled).catch((err: unknown) => {
        toast.show(toErrorMessage(err, 'Não foi possível alternar a tela cheia.'), {
          tone: 'error',
        });
      });
    },
    [setFullscreen, toast],
  );
  const onToggleFullscreen = useCallback(() => {
    if (!currentRoom && !fullscreen) return;
    changeFullscreen(!fullscreen);
  }, [currentRoom, fullscreen, changeFullscreen]);

  // Leaving the room (or losing it) while fullscreen would strand the user without chrome.
  useEffect(() => {
    if (fullscreen && !currentRoom) changeFullscreen(false);
  }, [fullscreen, currentRoom, changeFullscreen]);

  const openPopout = useCallback(
    (participantId: string | null) => {
      if (!currentRoom || !participantId) return;
      if (!can.popout) {
        // Without the window: the browser's picture-in-picture of that screen share (its stream
        // key is the participant id).
        if (can.nativeVideoPip) openNativePip(participantId);
        return;
      }
      concord()
        .openPopout({ room: currentRoom, participantId })
        .catch((err: unknown) => {
          toast.show(toErrorMessage(err, 'Não foi possível abrir a janela separada.'), {
            tone: 'error',
          });
        });
    },
    [can.popout, can.nativeVideoPip, openNativePip, currentRoom, toast],
  );
  // "Trazer de volta": closing the pop-out makes the live play here again.
  const closePopout = useCallback(() => {
    if (!can.popout) return;
    concord()
      .closePopout()
      .catch(() => undefined);
  }, [can.popout]);
  const showPopout = useCallback(() => {
    if (!can.popout) return;
    concord()
      .focusPopout()
      .catch(() => undefined);
  }, [can.popout]);

  const enableAudio = useCallback(() => {
    startAudio().catch(() => {
      toast.show('O áudio continua bloqueado. Tente clicar de novo.', { tone: 'error' });
    });
  }, [startAudio, toast]);

  useEffect(() => {
    if (audio.outputError) toast.show(audio.outputError, { tone: 'error', durationMs: 6000 });
  }, [audio.outputError, toast]);

  useHotkeys(
    {
      onToggleFullscreen,
      // One Esc, one step back: Jam search, "Recentes", music drawer, statistics panel, picker,
      // fullscreen, destaque → grid.
      onEscape: () => {
        if (jamSearchRoom !== null) closeJamSearch();
        else if (recentOpen) closeRecent();
        else if (musicOpen) closeMusic();
        else if (statsTarget) closeStats();
        else if (pickerOpen) closePicker();
        else if (fullscreen) changeFullscreen(false);
        else if (layout.canShowGrid) showGrid();
      },
      onToggleMute: () => {
        if (pickerOpen || !effectiveScreen || effectiveScreen.audio === null) return;
        audio.toggleMute(effectiveScreen.participantId);
      },
    },
    !settingsOpen,
  );

  return (
    <>
      <AppShell
        immersive={fullscreen}
        sidebarCollapsed={sidebarSetting}
        banner={
          <>
            {can.updates && <UpdateBanner />}
            <ConnectionBanner
              status={status}
              onConnectAnyway={() => saveSettings({ followDiscord: false })}
            />
            {connected && !audioPlayback && <AudioUnlockBanner onEnable={enableAudio} />}
          </>
        }
        brand={<SidebarBrand collapsed={sidebarCollapsed} onToggleCollapsed={toggleSidebar} />}
        sidebar={
          <Sidebar
            rooms={rooms}
            snapshot={snapshot}
            currentRoom={currentRoom}
            watchedIds={watchedKeys}
            jamRooms={jam.rooms}
            musicListening={listening.listening.length}
            musicOpen={musicOpen}
            collapsed={sidebarCollapsed}
            voice={voice}
            selfId={selfId}
            onToggleMusic={toggleMusic}
            onJoin={(roomId) => void enterRoom(roomId)}
            onWatch={(roomId, participantId) => void enterRoom(roomId, participantId)}
          />
        }
        userPanel={
          <>
            {currentRoom && (
              <RoomStatusPanel
                room={currentRoom}
                connectionState={connectionState}
                failed={error !== null}
                ping={ping}
                voice={voice}
                compact={sidebarCollapsed}
                onLeave={() => void leaveRoom()}
              />
            )}
            <UserPanel
              user={user}
              status={status}
              voice={voice}
              compact={sidebarCollapsed}
              onOpenSettings={openSettings}
              onOpenProfile={openProfile}
            />
          </>
        }
        header={
          <Header
            currentRoom={currentRoom}
            focusedKind={connected ? (effectiveStream?.kind ?? null) : null}
            fullscreen={fullscreen}
            windowMode={windowMode}
            onToggleFullscreen={onToggleFullscreen}
            onPopout={() => {
              if (windowMode === 'native') {
                if (effectiveStream) openNativePip(effectiveStream.key);
              } else if (effectiveStream?.kind === 'camera') openPip();
              else openPopout(effectiveScreen?.participantId ?? null);
            }}
            onOpenSettings={openSettings}
          />
        }
        footer={
          <BottomBar
            canStream={can.screenShare}
            defaultQuality={settings?.defaultQuality ?? DEFAULT_STREAM_QUALITY}
            broadcast={broadcast.state}
            switching={broadcast.switching}
            onStream={openPicker}
            onSwitch={openSwitchPicker}
            onStop={stopBroadcast}
            camera={camera.state}
            cameraSwitching={camera.switching}
            inRoom={connected}
            cameraDeviceId={settings?.cameraDeviceId ?? null}
            onToggleCamera={toggleCamera}
            onPickCamera={pickCamera}
            onCameraSettings={openCameraSettings}
            jamAvailable={jam.available}
            jamOpen={jamSearchRoom !== null}
            onOpenJam={openJamSearch}
          />
        }
        stageOverlay={
          <MusicDrawer
            open={musicOpen}
            jam={drawerJam}
            listening={listening}
            onClose={closeMusic}
          />
        }
      >
        <Stage
          currentRoom={currentRoom}
          connectionState={connectionState}
          error={error}
          streams={stageStreams}
          layout={layout}
          viewers={viewers}
          localViewers={viewers.get(selfId) ?? NO_VIEWERS}
          localCameraViewers={viewers.get(cameraKey(selfId)) ?? NO_VIEWERS}
          broadcast={broadcast.state}
          camera={camera.state}
          audio={audio}
          audioPlayback={audioPlayback}
          pipOpen={pipOpen}
          fullscreen={fullscreen}
          shortcutLabel={shortcutLabel}
          onWatch={watch}
          onUnwatch={unwatch}
          onFocus={focus}
          onShowGrid={showGrid}
          onRetry={() => {
            if (currentRoom) void enterRoom(currentRoom, focusedKey);
          }}
          onToggleFullscreen={onToggleFullscreen}
          onPopout={openPopout}
          onClosePopout={closePopout}
          onShowPopout={showPopout}
          onOpenPip={openPip}
          onClosePip={closePip}
          onStats={setStatsRequest}
          onEnableAudio={enableAudio}
          onStream={openPicker}
          onStopBroadcast={stopBroadcast}
          onSwitchSource={openSwitchPicker}
          onStopCamera={stopCamera}
          onPickCamera={openCameraSettings}
          musicCards={musicCards}
          onListen={listening.listen}
          onStopListening={listening.stop}
          onOpenMusic={openMusic}
        >
          {statsTarget && <StatsPanel target={statsTarget} onClose={closeStats} />}
        </Stage>
      </AppShell>
      {picker === 'start' && settings && (
        <SourcePicker
          rooms={rooms}
          currentRoom={currentRoom}
          settings={settings}
          starting={broadcast.state.status === 'starting'}
          onCancel={closePicker}
          onStart={startBroadcast}
          onEncoder={chooseEncoder}
        />
      )}
      {picker === 'switch' && settings && broadcast.state.status === 'live' && (
        <SourcePicker
          rooms={rooms}
          currentRoom={broadcast.state.room}
          settings={settings}
          starting={broadcast.switching}
          live={{
            sourceId: broadcast.state.sourceId,
            quality: broadcast.state.quality,
            audio: broadcast.state.audio,
          }}
          onCancel={closePicker}
          onStart={({ sourceId, sourceName, quality, audio: audioMode }) =>
            switchSource({ sourceId, sourceName, quality, audio: audioMode })
          }
          onEncoder={chooseEncoder}
        />
      )}
      {jamSearchRoom !== null && (
        <JamSearchModal
          room={jamSearchRoom}
          connected={connected}
          state={jam.rooms[jamSearchRoom] ?? null}
          clockOffsetMs={jam.clockOffsetMs}
          person={jamPersonOf}
          uploads={jamUploads}
          onAdded={onJamAdded}
          onOpenQueue={openJamQueue}
          onClose={closeJamSearch}
        />
      )}
      {settingsOpen && settings && (
        <SettingsView
          settings={settings}
          error={settingsError}
          user={user}
          initialSection={settingsSection}
          focusNickname={editProfile}
          rooms={rooms}
          participants={participants}
          platform={platform}
          version={concord().version}
          onUpdate={saveSettings}
          onClose={closeSettings}
          onRekey={onRekey}
          onSetNickname={onSetNickname}
        />
      )}
    </>
  );
}
