import { useCallback, useEffect, useRef, useState } from 'react';
import { Track } from 'livekit-client';
import type { Settings } from '../../lib/concord';
import { audioCaptureConstraints } from '../../lib/voice';
import { createVoiceProcessor, type VoiceProcessor } from '../../audio/voice/voiceProcessor';

export interface AudioInput {
  id: string;
  label: string;
}

/** The microphones (`audioinput` devices), kept up to date on `devicechange`. */
export function useAudioInputs(): { devices: AudioInput[]; refresh(): void } {
  const [devices, setDevices] = useState<AudioInput[]>([]);
  const sequence = useRef(0);
  const mounted = useRef(true);

  const refresh = useCallback(() => {
    const seq = ++sequence.current;
    navigator.mediaDevices.enumerateDevices().then(
      (list) => {
        if (!mounted.current || seq !== sequence.current) return;
        setDevices(
          list
            .filter(
              (device) =>
                device.kind === 'audioinput' &&
                device.deviceId !== '' &&
                device.deviceId !== 'default' &&
                device.deviceId !== 'communications',
            )
            .map((device, index) => ({
              id: device.deviceId,
              label: device.label || `Microfone ${index + 1}`,
            })),
        );
      },
      () => {
        // Keep the previous list; the system default is always offered.
      },
    );
  }, []);

  useEffect(() => {
    mounted.current = true;
    const media = navigator.mediaDevices;
    media.addEventListener('devicechange', refresh);
    refresh();
    return () => {
      mounted.current = false;
      media.removeEventListener('devicechange', refresh);
    };
  }, [refresh]);

  return { devices, refresh };
}

export function micErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'O Concord não tem permissão para usar o microfone.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'Microfone não encontrado. Confira se ele está conectado.';
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'O microfone está em uso por outro programa.';
  }
  return 'Não foi possível abrir o microfone.';
}

type CaptureState =
  | { status: 'idle' }
  | { status: 'starting' }
  | { status: 'on'; processor: VoiceProcessor; track: MediaStreamTrack }
  | { status: 'error'; message: string };

interface CaptureResult {
  key: string;
  state: CaptureState;
}

type SinkElement = HTMLAudioElement & { setSinkId?: (sinkId: string) => Promise<void> };

/**
 * Runs the microphone through the voice processor (the same chain a room uses) while `active`,
 * for the settings meter, and plays the processed voice back while `listen` (the test). Capture
 * restarts when the device or the capture options change and always stops on unmount.
 */
export function useMicMonitor(
  active: boolean,
  listen: boolean,
  settings: Settings,
  onOpened: () => void,
): { state: CaptureState; retry(): void } {
  const [result, setResult] = useState<CaptureResult | null>(null);
  const [run, setRun] = useState(0);
  const latest = useRef(settings);
  useEffect(() => {
    latest.current = settings;
  });

  const { voiceInputDeviceId, noiseSuppression, echoCancellation, autoGainControl } = settings;
  const key = `${run}:${voiceInputDeviceId ?? ''}:${noiseSuppression}:${echoCancellation}:${autoGainControl}`;

  useEffect(() => {
    if (!active) return;
    let alive = true;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    let processor: VoiceProcessor | null = null;
    const cleanup = (): void => {
      for (const track of stream?.getTracks() ?? []) track.stop();
      void processor?.destroy();
      void context?.close().catch(() => undefined);
    };
    const fail = (err: unknown): void => {
      cleanup();
      if (alive) setResult({ key, state: { status: 'error', message: micErrorMessage(err) } });
    };

    (async () => {
      const current = latest.current;
      stream = await navigator.mediaDevices.getUserMedia({
        audio: audioCaptureConstraints(current),
      });
      const mic = stream.getAudioTracks()[0];
      if (!alive || !mic) {
        cleanup();
        if (alive) throw new Error('no audio track');
        return;
      }
      mic.addEventListener(
        'ended',
        () => {
          if (alive) fail(new DOMException('', 'NotFoundError'));
        },
        { once: true },
      );
      context = new AudioContext();
      // The test hears the voice as a room would carry it, so it ignores push-to-talk.
      processor = createVoiceProcessor({
        noiseSuppression: current.noiseSuppression,
        inputVolume: current.voiceInputVolume,
        mode: 'voice_activity',
        sensitivityDb: current.voiceSensitivityDb,
        pttPressed: false,
        pttReleaseDelayMs: current.pushToTalkReleaseDelayMs,
      });
      await processor.init({ kind: Track.Kind.Audio, track: mic, audioContext: context });
      const processed = processor.processedTrack;
      if (!alive) {
        cleanup();
        return;
      }
      if (!processed) throw new Error('no processed track');
      setResult({ key, state: { status: 'on', processor, track: processed } });
      onOpened();
    })().catch(fail);

    return () => {
      alive = false;
      cleanup();
    };
  }, [active, key, onOpened]);

  const state: CaptureState = !active
    ? { status: 'idle' }
    : result?.key === key
      ? result.state
      : { status: 'starting' };

  // Live changes that do not need a new capture.
  const processor = state.status === 'on' ? state.processor : null;
  useEffect(() => {
    processor?.update({
      inputVolume: settings.voiceInputVolume,
      sensitivityDb: settings.voiceSensitivityDb,
    });
  }, [processor, settings.voiceInputVolume, settings.voiceSensitivityDb]);

  // Playback of the processed voice through the chosen output device.
  const track = state.status === 'on' ? state.track : null;
  const outputId = settings.audioOutputDeviceId;
  useEffect(() => {
    if (!listen || !track) return;
    const element: SinkElement = new Audio();
    element.srcObject = new MediaStream([track]);
    let alive = true;
    void (async () => {
      try {
        await element.setSinkId?.(outputId ?? '');
      } catch {
        // The system default keeps playing.
      }
      if (alive) await element.play().catch(() => undefined);
    })();
    return () => {
      alive = false;
      element.pause();
      element.srcObject = null;
    };
  }, [listen, track, outputId]);

  const retry = useCallback(() => setRun((previous) => previous + 1), []);
  return { state, retry };
}
