import { describe, expect, it } from 'vitest';
import { matchesKeyboard, matchesMouse, pttKeyFromKeyboard, pttKeyFromMouse } from './pttKey';

const key = (code: string) => pttKeyFromKeyboard({ code });

describe('pttKeyFromKeyboard', () => {
  it('maps letters to 0x41-0x5A with the letter as label', () => {
    expect(key('KeyA')).toMatchObject({ vk: 0x41, code: 'KeyA', label: 'A' });
    expect(key('KeyV')).toEqual({ vk: 0x56, code: 'KeyV', label: 'V' });
    expect(key('KeyZ')?.vk).toBe(0x5a);
  });

  it('maps digits to 0x30-0x39', () => {
    expect(key('Digit0')?.vk).toBe(0x30);
    expect(key('Digit5')).toMatchObject({ vk: 0x35, label: '5' });
    expect(key('Digit9')?.vk).toBe(0x39);
  });

  it('maps function keys F1-F24', () => {
    expect(key('F1')?.vk).toBe(0x70);
    expect(key('F12')?.vk).toBe(0x7b);
    expect(key('F13')).toEqual({ vk: 0x7c, code: 'F13', label: 'F13' });
    expect(key('F24')?.vk).toBe(0x87);
  });

  it('maps the numpad', () => {
    expect(key('Numpad0')?.vk).toBe(0x60);
    expect(key('Numpad5')).toMatchObject({ vk: 0x65, label: 'Num 5' });
    expect(key('Numpad9')?.vk).toBe(0x69);
    expect(key('NumpadMultiply')?.vk).toBe(0x6a);
    expect(key('NumpadAdd')?.vk).toBe(0x6b);
    expect(key('NumpadSubtract')?.vk).toBe(0x6d);
    expect(key('NumpadDecimal')?.vk).toBe(0x6e);
    expect(key('NumpadDivide')?.vk).toBe(0x6f);
  });

  it('maps modifiers and whitespace keys', () => {
    expect(key('Space')).toEqual({ vk: 0x20, code: 'Space', label: 'Espaço' });
    expect(key('Tab')?.vk).toBe(0x09);
    expect(key('CapsLock')?.vk).toBe(0x14);
    expect(key('ShiftLeft')).toMatchObject({ vk: 0xa0, label: 'Shift esquerdo' });
    expect(key('ShiftRight')?.vk).toBe(0xa1);
    expect(key('ControlLeft')).toMatchObject({ vk: 0xa2, label: 'Ctrl esquerdo' });
    expect(key('ControlRight')?.vk).toBe(0xa3);
    expect(key('AltLeft')?.vk).toBe(0xa4);
    expect(key('AltRight')).toMatchObject({ vk: 0xa5, label: 'Alt direito' });
  });

  it('maps navigation keys and arrows', () => {
    expect(key('Insert')?.vk).toBe(0x2d);
    expect(key('Delete')?.vk).toBe(0x2e);
    expect(key('Home')?.vk).toBe(0x24);
    expect(key('End')?.vk).toBe(0x23);
    expect(key('PageUp')?.vk).toBe(0x21);
    expect(key('PageDown')?.vk).toBe(0x22);
    expect(key('ArrowLeft')?.vk).toBe(0x25);
    expect(key('ArrowUp')?.vk).toBe(0x26);
    expect(key('ArrowRight')?.vk).toBe(0x27);
    expect(key('ArrowDown')?.vk).toBe(0x28);
    expect(key('Pause')?.vk).toBe(0x13);
    expect(key('ScrollLock')?.vk).toBe(0x91);
  });

  it('maps punctuation', () => {
    const table: Record<string, number> = {
      Backquote: 0xc0,
      Minus: 0xbd,
      Equal: 0xbb,
      BracketLeft: 0xdb,
      BracketRight: 0xdd,
      Backslash: 0xdc,
      Semicolon: 0xba,
      Quote: 0xde,
      Comma: 0xbc,
      Period: 0xbe,
      Slash: 0xbf,
      IntlBackslash: 0xe2,
      IntlRo: 0xc1,
    };
    for (const [code, vk] of Object.entries(table)) expect(key(code)?.vk).toBe(vk);
  });

  it('gives every mapped key a valid vk, its own code and a label of 1-32 chars', () => {
    const codes = [
      'KeyQ',
      'Digit1',
      'F7',
      'Numpad3',
      'NumpadAdd',
      'Space',
      'Tab',
      'CapsLock',
      'ShiftRight',
      'ControlRight',
      'AltLeft',
      'Insert',
      'Delete',
      'Home',
      'End',
      'PageUp',
      'PageDown',
      'ArrowLeft',
      'ArrowUp',
      'Pause',
      'ScrollLock',
      'Backquote',
      'Minus',
      'Equal',
      'Slash',
      'IntlBackslash',
      'IntlRo',
    ];
    for (const code of codes) {
      const k = key(code);
      expect(k, code).not.toBeNull();
      expect(k?.label.length, code).toBeGreaterThan(0);
      expect(k?.label.length, code).toBeLessThanOrEqual(32);
      expect(k?.code, code).toBe(code);
      expect(Number.isInteger(k?.vk), code).toBe(true);
      expect(k?.vk, code).toBeGreaterThanOrEqual(1);
      expect(k?.vk, code).toBeLessThanOrEqual(254);
    }
  });

  it('returns null for Escape, unknown and empty codes', () => {
    expect(key('Escape')).toBeNull();
    expect(key('Nope')).toBeNull();
    expect(key('')).toBeNull();
    expect(key('F25')).toBeNull();
    expect(key('KeyAA')).toBeNull();
    expect(key('MetaLeft')).toBeNull();
  });
});

describe('pttKeyFromMouse', () => {
  it('maps the middle and side buttons', () => {
    expect(pttKeyFromMouse(1)).toEqual({ vk: 0x04, code: 'Mouse3', label: 'Botão do meio' });
    expect(pttKeyFromMouse(3)).toEqual({ vk: 0x05, code: 'Mouse4', label: 'Mouse 4' });
    expect(pttKeyFromMouse(4)).toMatchObject({ vk: 0x06, code: 'Mouse5' });
    expect(pttKeyFromMouse(4)?.label.length).toBeGreaterThan(0);
  });

  it('rejects left, right and unknown buttons', () => {
    expect(pttKeyFromMouse(0)).toBeNull();
    expect(pttKeyFromMouse(2)).toBeNull();
    expect(pttKeyFromMouse(5)).toBeNull();
    expect(pttKeyFromMouse(-1)).toBeNull();
  });
});

describe('matchesKeyboard', () => {
  it('matches by KeyboardEvent.code', () => {
    const v = key('KeyV')!;
    expect(matchesKeyboard(v, { code: 'KeyV' })).toBe(true);
    expect(matchesKeyboard(v, { code: 'KeyB' })).toBe(false);
    expect(matchesKeyboard(v, { code: '' })).toBe(false);
  });

  it('tells left and right modifiers apart', () => {
    const left = key('ControlLeft')!;
    expect(matchesKeyboard(left, { code: 'ControlLeft' })).toBe(true);
    expect(matchesKeyboard(left, { code: 'ControlRight' })).toBe(false);
  });

  it('never matches a mouse key', () => {
    expect(matchesKeyboard(pttKeyFromMouse(3)!, { code: 'KeyV' })).toBe(false);
  });
});

describe('matchesMouse', () => {
  it('matches the mapped button only', () => {
    const m4 = pttKeyFromMouse(3)!;
    expect(matchesMouse(m4, 3)).toBe(true);
    expect(matchesMouse(m4, 4)).toBe(false);
    expect(matchesMouse(m4, 0)).toBe(false);
    expect(matchesMouse(pttKeyFromMouse(1)!, 1)).toBe(true);
    expect(matchesMouse(pttKeyFromMouse(4)!, 4)).toBe(true);
  });

  it('never matches a keyboard key', () => {
    for (const b of [0, 1, 2, 3, 4]) expect(matchesMouse(key('KeyV')!, b)).toBe(false);
  });
});
