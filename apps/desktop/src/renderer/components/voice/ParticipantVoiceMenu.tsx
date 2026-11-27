import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { VOICE_VOLUME_DEFAULT, VOICE_VOLUME_MAX, VOICE_VOLUME_MIN } from '@concord/shared';
import { clampMenuPosition, type Point } from '../../lib/contextMenu';
import { HeadphonesOffIcon } from '../icons';
import '../../styles/context-menu.css';
import '../../styles/voice.css';

interface ParticipantVoiceMenuProps {
  point: Point;
  /** Display name, for the accessible labels. */
  name: string;
  /** Saved volume, 0–200 %. */
  volume: number;
  locallyMuted: boolean;
  onVolume(volume: number): void;
  onToggleMute(): void;
  /** Esc, Tab, click outside, window blur/resize. */
  onClose(): void;
}

/**
 * Discord's per-user menu: a "Volume do usuário" slider (0–200 %) and "Silenciar para mim". It
 * stays open while the slider moves (unlike `<ContextMenu>`, whose items close it); the look is
 * the same panel. Both only affect what you hear.
 */
export function ParticipantVoiceMenu({
  point,
  name,
  volume,
  locallyMuted,
  onVolume,
  onToggleMute,
  onClose,
}: ParticipantVoiceMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const [position, setPosition] = useState<Point | null>(null);
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    setPosition(
      clampMenuPosition(
        point,
        { width: rect.width, height: rect.height },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  }, [point]);

  const placed = position !== null;
  useEffect(() => {
    if (placed) slider.current?.focus({ preventScroll: true });
  }, [placed]);

  useEffect(() => {
    const close = (): void => latestClose.current();
    const onPointerDown = (event: PointerEvent): void => {
      if (event.target instanceof Node && ref.current?.contains(event.target)) return;
      close();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('blur', close);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('blur', close);
      window.removeEventListener('resize', close);
    };
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    event.stopPropagation();
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      onClose();
    }
  };

  return createPortal(
    <div
      ref={ref}
      className="context-menu voice-menu"
      role="dialog"
      aria-label={`Voz de ${name}`}
      style={{
        left: position?.x ?? point.x,
        top: position?.y ?? point.y,
        visibility: position ? 'visible' : 'hidden',
      }}
      onKeyDown={onKeyDown}
      onContextMenu={(event) => event.preventDefault()}
    >
      <label className="voice-menu__volume">
        <span className="voice-menu__title">
          <span>Volume do usuário</span>
          <output className="voice-menu__value">{volume}%</output>
        </span>
        <input
          ref={slider}
          type="range"
          className="voice-menu__slider"
          min={VOICE_VOLUME_MIN}
          max={VOICE_VOLUME_MAX}
          step={1}
          value={volume}
          aria-label={`Volume de ${name}`}
          aria-valuetext={`${volume}%`}
          style={{ '--fill': `${(volume / VOICE_VOLUME_MAX) * 100}%` } as CSSProperties}
          onChange={(event) => onVolume(Number(event.currentTarget.value))}
          onDoubleClick={() => onVolume(VOICE_VOLUME_DEFAULT)}
        />
      </label>
      <div className="context-menu__separator" role="separator" />
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={locallyMuted}
        className="context-menu__item"
        onClick={onToggleMute}
      >
        <span className="context-menu__label">Silenciar para mim</span>
        <span className="voice-menu__check" data-on={locallyMuted ? 'true' : 'false'}>
          <HeadphonesOffIcon size={16} />
        </span>
      </button>
    </div>,
    document.body,
  );
}
