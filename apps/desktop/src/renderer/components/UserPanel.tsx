import type { UserInfo } from '@concord/shared';
import type { UseVoice } from '../hooks/useVoice';
import { statusLabel, statusShortLabel, statusTone } from '../lib/presence';
import type { PresenceConnectionStatus } from '../lib/concord';
import { Avatar } from './Avatar';
import { GearIcon, HeadphonesIcon, HeadphonesOffIcon, MicIcon, MicOffIcon } from './icons';
import '../styles/user-panel.css';

type PanelVoice = Pick<UseVoice, 'enabled' | 'muted' | 'deafened' | 'toggleMute' | 'toggleDeafen'>;

interface UserPanelProps {
  user: UserInfo;
  status: PresenceConnectionStatus;
  onOpenSettings(): void;
  /** Avatar/name click: settings on Conta, ready to edit the display name. */
  onOpenProfile(): void;
  /** Your voice: the mic and headphones buttons (disabled while there is no voice, i.e. no room). */
  voice?: PanelVoice;
  /** Collapsed sidebar: the avatar over the buttons, no name (the buttons keep their labels). */
  compact?: boolean;
}

const OFF = 'icon-btn user-panel__voice user-panel__voice--off';
const ON = 'icon-btn user-panel__voice';

export function UserPanel({
  user,
  status,
  onOpenSettings,
  onOpenProfile,
  voice,
  compact = false,
}: UserPanelProps) {
  const tone = statusTone(status);
  const label = statusLabel(status);
  const micLabel = voice?.muted ? 'Ativar microfone' : 'Desativar microfone';
  const deafenLabel = voice?.deafened ? 'Ativar áudio' : 'Desativar áudio';
  return (
    <div className={compact ? 'user-panel user-panel--compact' : 'user-panel'}>
      <button
        type="button"
        className="user-panel__profile"
        aria-label={`${user.displayName} — editar perfil`}
        title={`Editar perfil · ${label}`}
        onClick={onOpenProfile}
      >
        <span className="user-panel__avatar">
          <Avatar id={user.id} name={user.displayName} src={user.avatarUrl} />
          <span
            className={`user-panel__dot user-panel__dot--${tone}`}
            role="img"
            aria-label={label}
          />
        </span>
        {!compact && (
          <span className="user-panel__info">
            <span className="user-panel__name">{user.displayName}</span>
            <span className="user-panel__status">{statusShortLabel(status)}</span>
          </span>
        )}
      </button>
      {voice && (
        <>
          <button
            type="button"
            className={voice.muted ? OFF : ON}
            aria-label={micLabel}
            aria-pressed={voice.muted}
            title={micLabel}
            disabled={!voice.enabled}
            onClick={voice.toggleMute}
          >
            {voice.muted ? <MicOffIcon /> : <MicIcon />}
          </button>
          <button
            type="button"
            className={voice.deafened ? OFF : ON}
            aria-label={deafenLabel}
            aria-pressed={voice.deafened}
            title={deafenLabel}
            disabled={!voice.enabled}
            onClick={voice.toggleDeafen}
          >
            {voice.deafened ? <HeadphonesOffIcon /> : <HeadphonesIcon />}
          </button>
        </>
      )}
      <button
        type="button"
        className="icon-btn"
        aria-label="Configurações"
        title="Configurações"
        onClick={onOpenSettings}
      >
        <GearIcon />
      </button>
    </div>
  );
}
