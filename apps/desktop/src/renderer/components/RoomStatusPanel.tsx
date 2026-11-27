import { roomLabel, type RoomId } from '@concord/shared';
import type { RoomConnectionState } from '../hooks/useRoom';
import type { ServerPing } from '../hooks/useServerPing';
import type { UseVoice } from '../hooks/useVoice';
import { LeaveRoomIcon, RefreshIcon } from './icons';
import { PingIndicator } from './PingIndicator';
import '../styles/room-status-panel.css';

interface RoomStatusPanelProps {
  room: RoomId;
  connectionState: RoomConnectionState;
  /** Joining failed or the room dropped (the stage offers "Tentar de novo"). */
  failed: boolean;
  /** Latency to the server, instance and region (the bars on the left). */
  ping: ServerPing;
  /** Collapsed sidebar: ping bars over the leave button, the status only for screen readers. */
  compact?: boolean;
  /** The local microphone's state: "Voz conectada", or the error with "Tentar de novo". */
  voice?: Pick<UseVoice, 'status' | 'error' | 'retry'>;
  onLeave(): void;
}

type Tone = 'online' | 'pending' | 'error';

const FAILED: { label: string; tone: Tone } = { label: 'Sem conexão com a sala', tone: 'error' };

const VOICE_ON: { label: string; tone: Tone } = { label: 'Voz conectada', tone: 'online' };

const STATUS: Record<RoomConnectionState, { label: string; tone: Tone }> = {
  connected: { label: 'Conectado à sala', tone: 'online' },
  connecting: { label: 'Conectando…', tone: 'pending' },
  reconnecting: { label: 'Reconectando…', tone: 'pending' },
  // Shown while a join is starting over (e.g. right after an error retry).
  disconnected: { label: 'Conectando…', tone: 'pending' },
};

/**
 * The strip above the user panel while you are in a room (like Discord's "voice connected"):
 * ping bars, connection status, the room, and the button to leave it.
 */
export function RoomStatusPanel({
  room,
  connectionState,
  failed,
  ping,
  voice,
  onLeave,
  compact = false,
}: RoomStatusPanelProps) {
  const base = failed ? FAILED : STATUS[connectionState];
  const voiceError = !failed && connectionState === 'connected' && voice?.status === 'error';
  const status =
    !failed && connectionState === 'connected' && voice?.status === 'on' ? VOICE_ON : base;
  const label = roomLabel(room);
  return (
    <section
      className={compact ? 'room-status room-status--compact' : 'room-status'}
      aria-label={`Sala atual: ${label}`}
    >
      <PingIndicator ping={ping} />
      <div className={compact ? 'room-status__info sr-only' : 'room-status__info'} role="status">
        <span className={`room-status__state room-status__state--${status.tone}`}>
          {status.label}
        </span>
        {voiceError && voice?.error ? (
          <span className="room-status__room room-status__room--error" title={voice.error}>
            {voice.error}
          </span>
        ) : (
          <span className="room-status__room" title={label}>
            {label}
          </span>
        )}
      </div>
      {voiceError && voice && (
        <button
          type="button"
          className={
            compact ? 'icon-btn room-status__retry' : 'room-status__retry room-status__retry--text'
          }
          aria-label="Tentar de novo"
          data-tooltip="Tentar de novo"
          onClick={voice.retry}
        >
          {compact ? <RefreshIcon size={18} /> : 'Tentar de novo'}
        </button>
      )}
      <button
        type="button"
        className="icon-btn room-status__leave"
        aria-label="Sair da sala"
        data-tooltip="Sair da sala"
        onClick={onLeave}
      >
        <LeaveRoomIcon size={20} />
      </button>
    </section>
  );
}
