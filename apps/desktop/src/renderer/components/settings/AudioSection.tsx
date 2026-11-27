import { useEffect, useState } from 'react';
import type { Settings } from '../../lib/concord';
import { SettingsSection } from './SettingsSection';

interface AudioSectionProps {
  settings: Settings;
  /** This client has the pop-out window (`capabilities.popout`), which follows the device too. */
  popout?: boolean;
  onUpdate(patch: Partial<Settings>): void;
}

interface OutputDevice {
  id: string;
  label: string;
}

export function AudioSection({ settings, popout = true, onUpdate }: AudioSectionProps) {
  const [devices, setDevices] = useState<OutputDevice[]>([]);

  useEffect(() => {
    let active = true;
    navigator.mediaDevices.enumerateDevices().then(
      (list) => {
        if (!active) return;
        setDevices(
          list
            .filter((device) => device.kind === 'audiooutput' && device.deviceId !== 'default')
            .map((device, index) => ({
              id: device.deviceId,
              label: device.label || `Dispositivo ${index + 1}`,
            })),
        );
      },
      () => {
        // Leave the list empty; the system default is always offered.
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const selected = settings.audioOutputDeviceId ?? '';
  const selectedIsUnknown = selected !== '' && !devices.some((device) => device.id === selected);

  return (
    <SettingsSection id="audio" title="Áudio">
      <div className="field">
        <label className="field__label" htmlFor="settings-audio-output">
          Saída de áudio (voz e transmissões)
        </label>
        <select
          id="settings-audio-output"
          className="select"
          value={selected}
          onChange={(event) => onUpdate({ audioOutputDeviceId: event.target.value || null })}
        >
          <option value="">Padrão do sistema</option>
          {selectedIsUnknown && <option value={selected}>Dispositivo salvo (desconectado)</option>}
          {devices.map((device) => (
            <option key={device.id} value={device.id}>
              {device.label}
            </option>
          ))}
        </select>
        <p className="field__hint">
          Independente do Discord: dá para mandar a voz da sala e o som das transmissões para outro
          fone ou caixa. A troca vale na hora{popout ? ', inclusive na janela separada' : ''}.
        </p>
      </div>
    </SettingsSection>
  );
}
