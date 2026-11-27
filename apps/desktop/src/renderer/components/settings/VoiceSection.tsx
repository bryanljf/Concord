import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  PTT_RELEASE_DELAY_MAX_MS,
  PTT_RELEASE_DELAY_MIN_MS,
  VOICE_INPUT_VOLUME_MAX,
  VOICE_INPUT_VOLUME_MIN,
  VOICE_SENSITIVITY_MAX_DB,
  VOICE_SENSITIVITY_MIN_DB,
} from '@concord/shared';
import type { NoiseSuppressionMode, PushToTalkKey, VoiceInputMode } from '../../../preload/api';
import { capabilities } from '../../lib/capabilities';
import type { Settings } from '../../lib/concord';
import { pttKeyFromKeyboard, pttKeyFromMouse } from '../../lib/pttKey';
import { ShortcutRecorder } from '../ShortcutRecorder';
import { Spinner } from '../Spinner';
import { MicIcon, MicOffIcon } from '../icons';
import { SettingsSection } from './SettingsSection';
import { useAudioInputs, useMicMonitor } from './useMicMonitor';

interface VoiceSectionProps {
  settings: Settings;
  platform: string;
  onUpdate(patch: Partial<Settings>): void;
}

const MODES: { id: VoiceInputMode; label: string; desc: string }[] = [
  { id: 'voice_activity', label: 'Detecção de voz', desc: 'Transmite quando você fala.' },
  {
    id: 'push_to_talk',
    label: 'Pressione para falar',
    desc: 'Transmite enquanto a tecla é segurada.',
  },
];

const SUPPRESSION: { id: NoiseSuppressionMode; label: string; desc: string }[] = [
  { id: 'off', label: 'Desligada', desc: 'O som do microfone passa sem tratamento.' },
  { id: 'standard', label: 'Padrão do navegador', desc: 'A supressão do próprio sistema, leve.' },
  {
    id: 'rnnoise',
    label: 'RNNoise',
    desc: 'Remove teclado e ventilador, bem leve para o processador.',
  },
  {
    id: 'gtcrn',
    label: 'GTCRN (IA)',
    desc: 'O modelo neural mais forte, para ambientes barulhentos; a voz fica um pouco menos nítida (como numa ligação HD).',
  },
];

/** Meter scale: -100 dB (empty) to 0 dB (full). */
function dbToFraction(db: number): number {
  const span = VOICE_SENSITIVITY_MAX_DB - VOICE_SENSITIVITY_MIN_DB;
  return Math.min(1, Math.max(0, (db - VOICE_SENSITIVITY_MIN_DB) / span));
}

/** Records one keyboard key or mouse button (3/4/5) for push-to-talk. Esc cancels. */
function PushToTalkRecorder({
  value,
  onChange,
}: {
  value: PushToTalkKey | null;
  onChange(key: PushToTalkKey | null): void;
}) {
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    if (!recording) return;
    function handleKeyDown(event: KeyboardEvent): void {
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (event.code === 'Escape') {
        setRecording(false);
        return;
      }
      const key = pttKeyFromKeyboard(event);
      if (!key) return;
      setRecording(false);
      onChange(key);
    }
    function handleMouseDown(event: MouseEvent): void {
      const key = pttKeyFromMouse(event.button);
      if (!key) return;
      event.preventDefault();
      event.stopPropagation();
      setRecording(false);
      onChange(key);
    }
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('mousedown', handleMouseDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('mousedown', handleMouseDown, true);
    };
  }, [recording, onChange]);

  return (
    <div className="recorder">
      <div className="recorder__row">
        <button
          type="button"
          id="settings-voice-ptt"
          className={recording ? 'recorder__box recorder__box--recording' : 'recorder__box'}
          aria-pressed={recording}
          aria-label={
            recording
              ? 'Gravando tecla — Esc cancela'
              : `Tecla atual: ${value?.label ?? 'nenhuma'}. Clique para alterar`
          }
          onClick={() => setRecording((previous) => !previous)}
          onBlur={() => setRecording(false)}
        >
          <span className="recorder__value">
            {recording ? 'Pressione uma tecla ou botão do mouse…' : (value?.label ?? 'Nenhuma')}
          </span>
          <span className="recorder__tip">{recording ? 'Esc cancela' : 'Clique para alterar'}</span>
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={value === null}
          onClick={() => onChange(null)}
        >
          Remover
        </button>
      </div>
    </div>
  );
}

/** "Voz": microphone, sensitivity with a live meter, push-to-talk, processing and the test. */
export function VoiceSection({ settings, platform, onUpdate }: VoiceSectionProps) {
  const can = capabilities();
  const { devices, refresh } = useAudioInputs();
  const rootRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [testing, setTesting] = useState(false);
  const fillRef = useRef<HTMLDivElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const autoThreshold = useRef(-50);

  // The meter needs the microphone: only while this section is on screen or a test runs.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') {
      const timer = setTimeout(() => setVisible(true), 0);
      return () => clearTimeout(timer);
    }
    const observer = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      if (last) setVisible(last.isIntersecting);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const { state, retry } = useMicMonitor(visible || testing, testing, settings, refresh);
  const processor = state.status === 'on' ? state.processor : null;
  const pushToTalk = settings.voiceInputMode === 'push_to_talk';
  const automatic = settings.voiceSensitivityDb === null;

  // Level and threshold are drawn straight into the DOM (60 fps, no re-render).
  useEffect(() => {
    const fill = fillRef.current;
    const meter = meterRef.current;
    if (!processor || !fill || !meter) return;
    let frame = 0;
    const draw = (): void => {
      const level = dbToFraction(processor.levelDb());
      const threshold = processor.thresholdDb();
      autoThreshold.current = threshold;
      fill.style.clipPath = `inset(0 ${((1 - level) * 100).toFixed(1)}% 0 0)`;
      meter.style.setProperty('--threshold', `${(dbToFraction(threshold) * 100).toFixed(1)}%`);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      fill.style.clipPath = 'inset(0 100% 0 0)';
    };
  }, [processor]);

  const selectedDevice = settings.voiceInputDeviceId ?? '';
  const deviceIsUnknown =
    selectedDevice !== '' && !devices.some((device) => device.id === selectedDevice);
  const manualDb = settings.voiceSensitivityDb ?? -50;
  const meterStyle = {
    '--threshold': `${(dbToFraction(manualDb) * 100).toFixed(1)}%`,
  } as CSSProperties;

  return (
    <SettingsSection id="voz" title="Voz">
      <div ref={rootRef} className="voice-settings">
        <div className="field">
          <label className="field__label" htmlFor="settings-voice-input">
            Microfone
          </label>
          <select
            id="settings-voice-input"
            className="select"
            value={selectedDevice}
            onChange={(event) => onUpdate({ voiceInputDeviceId: event.target.value || null })}
          >
            <option value="">Padrão do sistema</option>
            {deviceIsUnknown && (
              <option value={selectedDevice}>Dispositivo salvo (desconectado)</option>
            )}
            {devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="settings-voice-volume">
            Volume de entrada
          </label>
          <div className="voice-slider">
            <input
              id="settings-voice-volume"
              type="range"
              className="range voice-slider__range"
              min={VOICE_INPUT_VOLUME_MIN}
              max={VOICE_INPUT_VOLUME_MAX}
              step={5}
              value={settings.voiceInputVolume}
              aria-valuetext={`${settings.voiceInputVolume} %`}
              onChange={(event) => onUpdate({ voiceInputVolume: Number(event.target.value) })}
            />
            <span className="voice-slider__value">{settings.voiceInputVolume} %</span>
          </div>
        </div>

        <fieldset className="settings__fieldset">
          <legend className="field__label">Modo de entrada</legend>
          <div className="radio-group radio-group--inline">
            {MODES.map((mode) => (
              <label key={mode.id} className="radio">
                <input
                  type="radio"
                  name="voice-input-mode"
                  value={mode.id}
                  checked={settings.voiceInputMode === mode.id}
                  onChange={() => onUpdate({ voiceInputMode: mode.id })}
                />
                <span className="radio__text">
                  <span className="radio__title">{mode.label}</span>
                  <span className="radio__desc">{mode.desc}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <span className="field__label" id="settings-voice-sensitivity-label">
            {pushToTalk ? 'Nível do microfone' : 'Sensibilidade de entrada'}
          </span>
          {!pushToTalk && (
            <label className="switch">
              <span className="switch__text">
                <span className="switch__title">Determinar a sensibilidade automaticamente</span>
                <span className="switch__desc">
                  Acompanha o ruído do ambiente. Desligado, você escolhe o limite na barra.
                </span>
              </span>
              <input
                type="checkbox"
                checked={automatic}
                onChange={(event) =>
                  onUpdate({
                    voiceSensitivityDb: event.target.checked
                      ? null
                      : Math.min(
                          VOICE_SENSITIVITY_MAX_DB,
                          Math.max(VOICE_SENSITIVITY_MIN_DB, Math.round(autoThreshold.current)),
                        ),
                  })
                }
              />
            </label>
          )}
          <div
            ref={meterRef}
            className={pushToTalk ? 'voice-meter voice-meter--plain' : 'voice-meter'}
            style={meterStyle}
          >
            <div
              ref={fillRef}
              className="voice-meter__fill"
              style={{ clipPath: 'inset(0 100% 0 0)' }}
            />
            {!pushToTalk && <div className="voice-meter__marker" aria-hidden="true" />}
            {!pushToTalk && (
              <input
                type="range"
                className="voice-meter__range"
                min={VOICE_SENSITIVITY_MIN_DB}
                max={VOICE_SENSITIVITY_MAX_DB}
                step={1}
                value={manualDb}
                disabled={automatic}
                aria-labelledby="settings-voice-sensitivity-label"
                aria-valuetext={`${manualDb} dB`}
                onChange={(event) => onUpdate({ voiceSensitivityDb: Number(event.target.value) })}
              />
            )}
          </div>
          <p className="field__hint" role="status">
            {state.status === 'starting' && <Spinner label="Abrindo o microfone" />}
            {state.status === 'on' &&
              (pushToTalk
                ? 'Nível do microfone ao vivo.'
                : automatic
                  ? 'Automático: o limite acompanha o ruído do ambiente.'
                  : `Limite em ${manualDb} dB: a parte verde da barra é o que passa.`)}
            {state.status === 'idle' && 'O medidor liga quando esta seção está na tela.'}
          </p>
          {state.status === 'error' && (
            <p className="field__error" role="alert">
              {state.message}{' '}
              <button type="button" className="btn btn--ghost btn--sm" onClick={retry}>
                Tentar de novo
              </button>
            </p>
          )}
        </div>

        <div className="voice-test">
          <div className="settings__actions">
            <button
              type="button"
              className={testing ? 'btn btn--sm' : 'btn btn--primary btn--sm'}
              aria-pressed={testing}
              onClick={() => setTesting((previous) => !previous)}
            >
              {testing ? <MicOffIcon size={16} /> : <MicIcon size={16} />}
              {testing ? 'Parar teste' : 'Testar microfone'}
            </button>
          </div>
          <p className="field__hint">
            Você se ouve na saída de áudio escolhida, já com a supressão de ruído e a sensibilidade
            aplicadas. Use fones: com caixas de som o microfone capta a si mesmo e dá microfonia.
          </p>
        </div>

        {pushToTalk && (
          <>
            <h3 className="settings__subheading">Pressione para falar</h3>
            <div className="field">
              <label className="field__label" htmlFor="settings-voice-ptt">
                Tecla ou botão do mouse
              </label>
              <PushToTalkRecorder
                value={settings.pushToTalkKey}
                onChange={(key) => onUpdate({ pushToTalkKey: key })}
              />
              <p className="field__hint">
                {can.globalPushToTalk
                  ? 'Funciona mesmo com o jogo em primeiro plano. Aceita qualquer tecla e os botões do meio, 4 e 5 do mouse.'
                  : 'Neste aparelho só funciona com a janela do Concord em foco.'}
                {settings.pushToTalkKey === null && ' Sem tecla escolhida, você não transmite.'}
              </p>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="settings-voice-ptt-delay">
                Atraso ao soltar
              </label>
              <div className="voice-slider">
                <input
                  id="settings-voice-ptt-delay"
                  type="range"
                  className="range voice-slider__range"
                  min={PTT_RELEASE_DELAY_MIN_MS}
                  max={PTT_RELEASE_DELAY_MAX_MS}
                  step={50}
                  value={settings.pushToTalkReleaseDelayMs}
                  aria-valuetext={`${settings.pushToTalkReleaseDelayMs} ms`}
                  onChange={(event) =>
                    onUpdate({ pushToTalkReleaseDelayMs: Number(event.target.value) })
                  }
                />
                <span className="voice-slider__value">{settings.pushToTalkReleaseDelayMs} ms</span>
              </div>
            </div>
          </>
        )}

        <h3 className="settings__subheading">Processamento de voz</h3>
        <fieldset className="settings__fieldset">
          <legend className="field__label">Supressão de ruído</legend>
          <div className="radio-group radio-group--inline">
            {SUPPRESSION.map((mode) => (
              <label key={mode.id} className="radio">
                <input
                  type="radio"
                  name="voice-noise-suppression"
                  value={mode.id}
                  checked={settings.noiseSuppression === mode.id}
                  onChange={() => onUpdate({ noiseSuppression: mode.id })}
                />
                <span className="radio__text">
                  <span className="radio__title">{mode.label}</span>
                  <span className="radio__desc">{mode.desc}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="switch">
          <span className="switch__text">
            <span className="switch__title">Cancelamento de eco</span>
            <span className="switch__desc">
              Evita que a voz dos outros, saindo das caixas, volte pelo seu microfone.
            </span>
          </span>
          <input
            type="checkbox"
            checked={settings.echoCancellation}
            onChange={(event) => onUpdate({ echoCancellation: event.target.checked })}
          />
        </label>
        <label className="switch">
          <span className="switch__text">
            <span className="switch__title">Controle automático de ganho</span>
            <span className="switch__desc">
              Mantém o volume da sua voz parecido ao falar baixo ou alto.
            </span>
          </span>
          <input
            type="checkbox"
            checked={settings.autoGainControl}
            onChange={(event) => onUpdate({ autoGainControl: event.target.checked })}
          />
        </label>

        {can.shortcut && (
          <>
            <h3 className="settings__subheading">Atalhos globais</h3>
            <div className="field">
              <label className="field__label" htmlFor="settings-voice-mute-shortcut">
                Ativar/desativar microfone
              </label>
              <ShortcutRecorder
                id="settings-voice-mute-shortcut"
                value={settings.muteShortcut}
                platform={platform}
                clearable
                onChange={(muteShortcut) => onUpdate({ muteShortcut })}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="settings-voice-deafen-shortcut">
                Ativar/desativar áudio
              </label>
              <ShortcutRecorder
                id="settings-voice-deafen-shortcut"
                value={settings.deafenShortcut}
                platform={platform}
                clearable
                onChange={(deafenShortcut) => onUpdate({ deafenShortcut })}
              />
              <p className="field__hint">
                Funcionam mesmo com o jogo em primeiro plano. Silenciar o áudio também desliga o
                microfone, como no Discord.
              </p>
            </div>
          </>
        )}
      </div>
    </SettingsSection>
  );
}
