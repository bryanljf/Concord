import type { MouseEvent } from 'react';
import { roomLabel, userIdOf, type PresenceParticipant, type RoomId } from '@concord/shared';
import { useContextMenu } from '../hooks/useContextMenu';
import { useLongPress } from '../hooks/useLongPress';
import type { UseVoice } from '../hooks/useVoice';
import { formatJoinedAgo } from '../lib/format';
import { dispatchContextMenu } from '../lib/touch';
import { Avatar } from './Avatar';
import { CameraIcon, HeadphonesOffIcon, MicOffIcon, PhoneIcon } from './icons';
import { ParticipantVoiceMenu } from './voice/ParticipantVoiceMenu';
import '../styles/voice.css';

/** What a row of the current room needs from the voice session. */
export type RowVoice = Pick<
  UseVoice,
  'peers' | 'volumeFor' | 'setVolumeFor' | 'isLocallyMuted' | 'toggleLocalMute'
>;

interface ParticipantRowProps {
  room: RoomId;
  participant: PresenceParticipant;
  /** You are watching this live in the current room. */
  watching: boolean;
  now: number;
  /** Voice of the current room (undefined for other rooms: nothing about voice is drawn). */
  voice?: RowVoice;
  /** Your own identity: your row has no per-user menu. */
  selfId?: string;
  onWatch(room: RoomId, participantId: string): void;
}

export function ParticipantRow({
  room,
  participant,
  watching,
  now,
  voice,
  selfId,
  onWatch,
}: ParticipantRowProps) {
  const className = participant.streaming ? 'participant participant--streaming' : 'participant';
  const peer = voice?.peers.get(participant.id);
  const userId = userIdOf(participant.id);
  const isSelf = selfId !== undefined && participant.id === selfId;
  const menuEnabled = voice !== undefined && !isSelf;
  const contextMenu = useContextMenu<null>();
  const longPress = useLongPress(dispatchContextMenu, menuEnabled);
  const locallyMuted = menuEnabled && voice.isLocallyMuted(userId);
  const speaking = peer?.speaking === true && !peer.micMuted && !locallyMuted;
  const handlers = menuEnabled
    ? {
        ...longPress,
        onContextMenu: (event: MouseEvent<HTMLElement>) => contextMenu.onContextMenu(event, null),
      }
    : {};
  return (
    <li
      className={className}
      title={`${participant.name} — ${formatJoinedAgo(participant.joinedAt, now)}`}
      {...handlers}
    >
      <span
        className={
          speaking ? 'participant__avatar participant__avatar--speaking' : 'participant__avatar'
        }
      >
        <Avatar id={participant.id} name={participant.name} src={participant.avatarUrl} size="sm" />
      </span>
      <span className="participant__name">{participant.name}</span>
      {locallyMuted && (
        <span
          className="participant__voice participant__voice--local"
          role="img"
          aria-label="Silenciado para você"
          data-tooltip="Silenciado para você"
        >
          <HeadphonesOffIcon size={16} />
        </span>
      )}
      {peer?.micMuted && (
        <span
          className="participant__voice"
          role="img"
          aria-label="Microfone desligado"
          data-tooltip="Microfone desligado"
        >
          <MicOffIcon size={16} />
        </span>
      )}
      {peer?.deafened && (
        <span
          className="participant__voice"
          role="img"
          aria-label="Áudio desativado"
          data-tooltip="Áudio desativado"
        >
          <HeadphonesOffIcon size={16} />
        </span>
      )}
      {participant.client === 'web' && (
        // Same look as the camera glyph (`participant__client` is there for its own style).
        <span
          className="participant__camera participant__client"
          role="img"
          aria-label="No celular"
          data-tooltip="No celular"
        >
          <PhoneIcon size={16} />
        </span>
      )}
      {participant.camera && (
        <span
          className="participant__camera"
          role="img"
          aria-label="Câmera ligada"
          data-tooltip="Câmera ligada"
        >
          <CameraIcon size={16} />
        </span>
      )}
      {participant.streaming && (
        <button
          type="button"
          className={
            watching ? 'participant__live participant__live--watching' : 'participant__live'
          }
          data-navitem
          aria-label={
            watching
              ? `Destacar ${participant.name}, que você já está assistindo`
              : `Assistir ${participant.name} em ${roomLabel(room)}`
          }
          title={watching ? 'Você está assistindo — clique para destacar' : 'Assistir'}
          onClick={() => onWatch(room, participant.id)}
        >
          <span className="badge-live">AO VIVO</span>
        </button>
      )}
      {menuEnabled && contextMenu.menu && (
        <ParticipantVoiceMenu
          point={contextMenu.menu.point}
          name={participant.name}
          volume={voice.volumeFor(userId)}
          locallyMuted={locallyMuted}
          onVolume={(volume) => voice.setVolumeFor(userId, volume)}
          onToggleMute={() => voice.toggleLocalMute(userId)}
          onClose={contextMenu.close}
        />
      )}
    </li>
  );
}
