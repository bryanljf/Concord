import type { PushToTalkKey } from '../../preload/api';

/** `KeyboardEvent.code` → Windows virtual-key code (what main polls) and the pt-BR label. */
const KEYS = new Map<string, { vk: number; label: string }>();

function add(code: string, vk: number, label: string): void {
  KEYS.set(code, { vk, label });
}

for (let i = 0; i < 26; i++) {
  const letter = String.fromCharCode(65 + i);
  add(`Key${letter}`, 0x41 + i, letter);
}
for (let i = 0; i <= 9; i++) {
  add(`Digit${i}`, 0x30 + i, String(i));
  add(`Numpad${i}`, 0x60 + i, `Num ${i}`);
}
for (let i = 1; i <= 24; i++) add(`F${i}`, 0x70 + i - 1, `F${i}`);

const OTHERS: [code: string, vk: number, label: string][] = [
  ['NumpadMultiply', 0x6a, 'Num *'],
  ['NumpadAdd', 0x6b, 'Num +'],
  ['NumpadSubtract', 0x6d, 'Num -'],
  ['NumpadDecimal', 0x6e, 'Num ,'],
  ['NumpadDivide', 0x6f, 'Num /'],
  ['Space', 0x20, 'Espaço'],
  ['Tab', 0x09, 'Tab'],
  ['CapsLock', 0x14, 'Caps Lock'],
  ['ShiftLeft', 0xa0, 'Shift esquerdo'],
  ['ShiftRight', 0xa1, 'Shift direito'],
  ['ControlLeft', 0xa2, 'Ctrl esquerdo'],
  ['ControlRight', 0xa3, 'Ctrl direito'],
  ['AltLeft', 0xa4, 'Alt esquerdo'],
  ['AltRight', 0xa5, 'Alt direito'],
  ['Insert', 0x2d, 'Insert'],
  ['Delete', 0x2e, 'Delete'],
  ['Home', 0x24, 'Home'],
  ['End', 0x23, 'End'],
  ['PageUp', 0x21, 'Page Up'],
  ['PageDown', 0x22, 'Page Down'],
  ['ArrowLeft', 0x25, 'Seta para a esquerda'],
  ['ArrowUp', 0x26, 'Seta para cima'],
  ['ArrowRight', 0x27, 'Seta para a direita'],
  ['ArrowDown', 0x28, 'Seta para baixo'],
  ['Pause', 0x13, 'Pause'],
  ['ScrollLock', 0x91, 'Scroll Lock'],
  ['Backquote', 0xc0, '`'],
  ['Minus', 0xbd, '-'],
  ['Equal', 0xbb, '='],
  ['BracketLeft', 0xdb, '['],
  ['BracketRight', 0xdd, ']'],
  ['Backslash', 0xdc, '\\'],
  ['Semicolon', 0xba, ';'],
  ['Quote', 0xde, "'"],
  ['Comma', 0xbc, ','],
  ['Period', 0xbe, '.'],
  ['Slash', 0xbf, '/'],
  ['IntlBackslash', 0xe2, '\\ (ISO)'],
  ['IntlRo', 0xc1, '/ (ABNT)'],
];
for (const [code, vk, label] of OTHERS) add(code, vk, label);

/** Mouse buttons usable for push-to-talk, by `MouseEvent.button` (left and right are not). */
const MOUSE = new Map<number, PushToTalkKey>([
  [1, { vk: 0x04, code: 'Mouse3', label: 'Botão do meio' }],
  [3, { vk: 0x05, code: 'Mouse4', label: 'Mouse 4' }],
  [4, { vk: 0x06, code: 'Mouse5', label: 'Mouse 5' }],
]);

/** The push-to-talk key for a pressed keyboard key; null for an unknown key and for Escape. */
export function pttKeyFromKeyboard(event: Pick<KeyboardEvent, 'code'>): PushToTalkKey | null {
  const entry = KEYS.get(event.code);
  return entry ? { vk: entry.vk, code: event.code, label: entry.label } : null;
}

/** The push-to-talk key for `MouseEvent.button` 1 (middle), 3 (back) or 4 (forward); else null. */
export function pttKeyFromMouse(button: number): PushToTalkKey | null {
  const key = MOUSE.get(button);
  return key ? { ...key } : null;
}

export function matchesKeyboard(key: PushToTalkKey, event: Pick<KeyboardEvent, 'code'>): boolean {
  return key.code === event.code;
}

export function matchesMouse(key: PushToTalkKey, button: number): boolean {
  const mouse = MOUSE.get(button);
  return mouse !== undefined && key.code === mouse.code;
}
