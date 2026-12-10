// Procedural music: a tiny WebAudio step sequencer (no audio files) + the speaker/room-audibility logic.
// Pure data + scheduling helpers (TRACKS, eventsForStep, ...) are Node-safe; install(game) needs a browser.
//
// game.music = { tracks, queue, nowPlaying, playing, add(id), skip(), isRoomAudible(roomId), toggleRoom(roomId),
//   remove(i), clear(), volume, autoDj, elapsed(), duration(), beat, spectrum(n) }
// - queue: array of track objects waiting to play; nowPlaying: the track object or null.
// - beat: { pulse 0..1 (kick/beat flash), snare, step, bar, bpm, count } for visuals (dance floor, speakers, DJ).
import { INK, createBuffer, dot, outlineSilhouette, toCanvas } from '../gfx/draw.js';
import { speakerSprite } from '../world/roomkit.js';

// --------------------------------------------------------------------------------------------------
// Track data. Patterns are 16-step (sixteenth) strings per bar.
//   drums: x normal, X accent, o ghost, . rest. bass: r root, o octave, f fifth, b flat-7. lead: '.' rest,
//   '-' hold, 0-9/a-z = scale degree (wraps into the next octave). chords: [semitones from root, type] per bar.
//   arr: one string per loop, letters = active layers (d drums, c chords, b bass, l lead).
// --------------------------------------------------------------------------------------------------
const CHORD_TYPES = {
  maj: [0, 4, 7], min: [0, 3, 7], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], dom7: [0, 4, 7, 10],
  min9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], sus4: [0, 5, 7],
};
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const PENT_MIN = [0, 3, 5, 7, 10];
const MIXO = [0, 2, 4, 5, 7, 9, 10];

export const TRACKS = [
  {
    id: 'cafezinho', name: 'Cafezinho no Escuro', mood: 'Lo-fi chuvoso', bpm: 78, swing: 0.2,
    root: 50, scale: PENT_MIN, bars: 4,
    chords: [[0, 'min9'], [8, 'maj7'], [5, 'min9'], [7, 'dom7']],
    drums: { kick: 'x.....x..x......', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo' },
    chordPat: 'x.....x.........', chordDur: 5, chordWave: 'triangle', chordCut: 1500, chordGain: 0.11,
    bassPat: 'r.....r...f.r...', bassWave: 'triangle', bassCut: 420, bassGain: 0.5,
    lead: ['3...2.0.....2.3.', '4...3.2...0.....', '2...3.5...3.2...', '3.......0.2.3...'],
    leadOct: 12, leadWave: 'triangle', leadGain: 0.13, echo: 0.45, leadRing: 1, crackle: true,
    arr: ['cb', 'dcb', 'dcbl', 'dcbl', 'cl', 'dcbl', 'dcbl', 'dc'],
  },
  {
    id: 'pastel', name: 'Pastel de Feira 8-bit', mood: 'Chiptune animado', bpm: 128, swing: 0,
    root: 48, scale: MAJOR, bars: 4,
    chords: [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']],
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' },
    chordMode: 'arp', chordPat: 'x.x.x.x.x.x.x.x.', chordDur: 1.4, chordWave: 'square', chordCut: 3500, chordGain: 0.07, arpOrder: [0, 1, 2, 4, 2, 1],
    bassPat: 'r.o.r.o.r.o.r.o.', bassWave: 'square', bassCut: 900, bassGain: 0.28,
    lead: ['4.2.0.2.4.4.4...', '2.2.2...2.4.5...', '5.5.5.4.2.2.0...', '2.4.5.4.2...0...'],
    leadOct: 24, leadWave: 'pulse', leadGain: 0.1, echo: 0.2, leadRing: 0,
    arr: ['cb', 'dcb', 'dcbl', 'dcbl', 'dcb', 'dcbl', 'dcbl', 'dcbl'],
  },
  {
    id: 'synthwave', name: 'Pão de Queijo Synthwave', mood: 'Estrada à noite', bpm: 100, swing: 0,
    root: 45, scale: MINOR, bars: 4,
    chords: [[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']],
    drums: { kick: 'x...x...x...x...', snare: '....X.......X...', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', ohat: '..x...x...x...x.' },
    chordPat: 'x...............', chordDur: 15, chordWave: 'sawtooth', chordCut: 1100, chordGain: 0.075, chordSlow: true,
    bassPat: 'rrorrrorrrorrror', bassWave: 'sawtooth', bassCut: 380, bassGain: 0.36,
    lead: ['4...2...0...2...', '5...7...9...7...', '9...7...4...2...', '6...4...2...6...'],
    leadOct: 24, leadWave: 'sawtooth', leadGain: 0.085, echo: 0.5, leadRing: 2,
    arr: ['cb', 'dcb', 'dcbl', 'dcbl', 'cbl', 'dcbl', 'dcbl', 'dcb'],
  },
  {
    id: 'boteco', name: 'Boteco do Ciborgue', mood: 'House de balada', bpm: 124, swing: 0,
    root: 41, scale: MINOR, bars: 4,
    chords: [[0, 'min7'], [8, 'maj7'], [3, 'maj7'], [10, 'dom7']],
    drums: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: 'o.o.o.o.o.o.o.o.', ohat: '..x...x...x...x.' },
    chordPat: '..x...x...x..x..', chordDur: 2, chordWave: 'sawtooth', chordCut: 1800, chordGain: 0.07,
    bassPat: '..r...r...r...ro', bassWave: 'sawtooth', bassCut: 300, bassGain: 0.4,
    lead: ['...3...5.....2..', '...3...7.....5..', '...5...7...9.7..', '...6...4.....2..'],
    leadOct: 24, leadWave: 'square', leadGain: 0.08, echo: 0.4, leadRing: 0,
    arr: ['dcb', 'dcb', 'dcbl', 'dcbl', 'cb', 'dcbl', 'dcbl', 'dcb'],
  },
  {
    id: 'estufa', name: 'Madrugada na Estufa', mood: 'Ambiente viajante', bpm: 64, swing: 0,
    root: 52, scale: PENT_MIN, bars: 4,
    chords: [[0, 'min9'], [5, 'sus4'], [8, 'maj7'], [3, 'maj']],
    drums: { kick: 'x.......x.......', hat: 'o...o...o...o...' },
    chordPat: 'x...............', chordDur: 16, chordWave: 'sine', chordCut: 2200, chordGain: 0.12, chordSlow: true,
    bassPat: 'r...............', bassWave: 'sine', bassCut: 300, bassGain: 0.5,
    lead: ['7.....4.........', '....5.........9.', '6.......4.......', '....7...5.......'],
    leadOct: 12, leadWave: 'sine', leadGain: 0.15, echo: 0.65, leadRing: 4,
    arr: ['cb', 'cbl', 'dcbl', 'dcbl', 'cbl', 'dcbl', 'dcbl', 'cb'],
  },
  {
    id: 'fliperama', name: 'Fliperama Turbo', mood: 'Chiptune acelerado', bpm: 160, swing: 0,
    root: 40, scale: MINOR, bars: 4,
    chords: [[0, 'min'], [8, 'maj'], [10, 'maj'], [7, 'maj']],
    drums: { kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x..x', hat: 'xoxoxoxoxoxoxoxo' },
    chordMode: 'arp', chordPat: 'xxxxxxxxxxxxxxxx', chordDur: 0.9, chordWave: 'square', chordCut: 4000, chordGain: 0.05, arpOrder: [0, 1, 2, 1],
    bassPat: 'r.ror.ror.ror.ro', bassWave: 'square', bassCut: 800, bassGain: 0.26,
    lead: ['4.5.4.2.0.2.4...', '2.3.2.0.0.2.3...', '5.7.5.4.2.4.5...', '6.4.2.4.6.4.2...'],
    leadOct: 24, leadWave: 'pulse', leadGain: 0.09, echo: 0.15, leadRing: 0,
    arr: ['dcb', 'dcbl', 'dcbl', 'dcbl', 'cbl', 'dcbl', 'dcbl', 'dcbl'],
  },
  {
    id: 'bossa', name: 'Bossa do Gato Preto', mood: 'Jazzinho suave', bpm: 92, swing: 0.12,
    root: 55, scale: MAJOR, bars: 4,
    chords: [[0, 'maj7'], [9, 'min7'], [2, 'min7'], [7, 'dom7']],
    drums: { kick: 'x..x....x..x....', rim: 'x..x..x...x..x..', hat: 'x.x.x.x.x.x.x.x.' },
    chordPat: 'x..x..x...x..x..', chordDur: 2, chordWave: 'triangle', chordCut: 1700, chordGain: 0.1,
    bassPat: 'r.....f...r...f.', bassWave: 'triangle', bassCut: 450, bassGain: 0.5,
    lead: ['4...2.4...5.4.2.', '4...5.7...5.4.2.', '5...4.2...0.2.4.', '2...4.5...4.2.0.'],
    leadOct: 12, leadWave: 'sine', leadGain: 0.14, echo: 0.3, leadRing: 1,
    arr: ['dcb', 'dcb', 'dcbl', 'dcbl', 'cbl', 'dcbl', 'dcbl', 'dcb'],
  },
  {
    id: 'forro', name: 'Forró do Robô', mood: 'Baião eletrônico', bpm: 112, swing: 0.08,
    root: 50, scale: MIXO, bars: 4,
    chords: [[0, 'maj'], [5, 'maj'], [7, 'dom7'], [0, 'maj']],
    drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: '.x.x.x.x.x.x.x.x' },
    chordPat: 'x.x.x.x.x.x.x.x.', chordDur: 1.4, chordWave: 'sawtooth', chordCut: 1500, chordGain: 0.05,
    bassPat: 'r..f..r.r..f..r.', bassWave: 'triangle', bassCut: 500, bassGain: 0.45,
    lead: ['4.4.5.4.2...0...', '5.5.7.5.4...2...', '4.4.5.4.2.2.4...', '5.4.2.0.2.4.....'],
    leadOct: 12, leadWave: 'sawtooth', leadGain: 0.07, vibrato: true, echo: 0.2, leadRing: 0,
    arr: ['dcb', 'dcbl', 'dcbl', 'dcbl', 'dcb', 'dcbl', 'dcbl', 'dcbl'],
  },
];

export const trackById = (id) => TRACKS.find((t) => t.id === id) ?? null;
export const stepDuration = (track) => 60 / track.bpm / 4;
export const trackDuration = (track) => track.arr.length * track.bars * 16 * stepDuration(track);
export const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);

/** Scale degree (0 = tonic, wraps to the next octave) → semitones above the tonic. */
export function degreeToSemi(scale, d) {
  return scale[d % scale.length] + 12 * Math.floor(d / scale.length);
}
/** MIDI notes of the chord for a bar, folded to stay within ~1.5 octaves of the root. */
export function chordNotes(track, bar) {
  const [semi, type] = track.chords[bar % track.chords.length];
  return CHORD_TYPES[type].map((i) => {
    let n = track.root + semi + i;
    while (n > track.root + 21) n -= 12;
    return n;
  });
}
const VEL = { x: 0.8, X: 1, o: 0.4 };
const hitsBefore = (pat, s) => { let c = 0; for (let i = 0; i < s; i++) if (pat[i] !== '.') c++; return c; };
const hitCount = (pat) => hitsBefore(pat, 16);

/**
 * Everything that happens on one sixteenth step: [{ inst, midi?, notes?, dur (in steps), vel }].
 * inst: kick snare clap hat ohat rim | bass | chord | lead. `step` counts across the whole loop (0..bars*16-1).
 */
export function eventsForStep(track, loopIdx, step) {
  const layers = track.arr[loopIdx % track.arr.length];
  const bar = Math.floor(step / 16), s = step % 16, ev = [];
  const lastBar = bar === track.bars - 1;
  if (layers.includes('d')) {
    const fill = lastBar && s >= 12 && track.fill !== false && loopIdx % 2 === 1;
    for (const inst of ['kick', 'snare', 'clap', 'hat', 'ohat', 'rim']) {
      const pat = track.drums[inst];
      if (!pat) continue;
      const ch = pat[s];
      if (ch === '.' || ch === undefined) continue;
      if (fill && ((inst === 'kick' && s > 12) || inst === 'snare' || inst === 'clap')) continue;
      ev.push({ inst, dur: 1, vel: VEL[ch] ?? 0.8 });
    }
    if (fill && track.drums.snare) ev.push({ inst: 'snare', dur: 1, vel: 0.45 + (s - 12) * 0.18 });
  }
  if (layers.includes('b') && track.bassPat) {
    const ch = track.bassPat[s];
    if (ch && ch !== '.') {
      const off = { r: 0, o: 12, f: 7, b: 10 }[ch] ?? 0;
      const [semi] = track.chords[bar % track.chords.length];
      let midi = track.root + semi - 12 + off;
      if (midi < 28) midi += 12;
      let j = s + 1;
      while (j < 16 && track.bassPat[j] === '.') j++;
      ev.push({ inst: 'bass', midi, dur: j - s, vel: 1 });
    }
  }
  if (layers.includes('c') && track.chordPat) {
    const ch = track.chordPat[s];
    if (ch && ch !== '.') {
      const notes = chordNotes(track, bar);
      if (track.chordMode === 'arp') {
        const ext = [...notes, ...notes.map((n) => n + 12)];
        const order = track.arpOrder ?? [0, 1, 2, 1];
        const idx = bar * hitCount(track.chordPat) + hitsBefore(track.chordPat, s);
        ev.push({ inst: 'chord', notes: [ext[order[idx % order.length] % ext.length]], dur: track.chordDur, vel: 1 });
      } else ev.push({ inst: 'chord', notes, dur: track.chordDur, vel: 1 });
    }
  }
  if (layers.includes('l') && track.lead) {
    const pat = track.lead[bar % track.lead.length];
    const ch = pat[s];
    if (ch && ch !== '.' && ch !== '-') {
      const d = parseInt(ch, 36);
      let j = s + 1;
      while (j < 16 && pat[j] === '-') j++;
      ev.push({ inst: 'lead', midi: track.root + (track.leadOct ?? 12) + degreeToSemi(track.scale, d), dur: j - s + (track.leadRing ?? 0), vel: 1 });
    }
  }
  return ev;
}

// --------------------------------------------------------------------------------------------------
// Synth voices (WebAudio). `a` = the audio graph made by makeAudio().
// --------------------------------------------------------------------------------------------------
function makeAudio() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC({ latencyHint: 'interactive' });
  const room = ctx.createGain(); room.gain.value = 0;
  const bus = ctx.createGain(); bus.gain.value = 0.85;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
  const analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.7;
  bus.connect(comp); comp.connect(analyser); analyser.connect(room); room.connect(ctx.destination);
  const delay = ctx.createDelay(1.5), fb = ctx.createGain(), wet = ctx.createGain();
  fb.gain.value = 0.38; wet.gain.value = 0.5; delay.delayTime.value = 0.3;
  delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(bus);
  const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const re = new Float32Array(33), im = new Float32Array(33);
  for (let n = 1; n <= 32; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
  const pulse = ctx.createPeriodicWave(re, im);
  return { ctx, room, bus, delay, wet, analyser, noise: nb, pulse, freq: new Uint8Array(analyser.frequencyBinCount) };
}
const envGain = (a, t, peak, dur, attack = 0.003) => {
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  return g;
};
function noiseSrc(a, t, dur, filterType, freq, q = 0.7) {
  const src = a.ctx.createBufferSource();
  src.buffer = a.noise; src.loop = true;
  const f = a.ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
  src.connect(f);
  src.start(t, Math.random() * 0.8); src.stop(t + dur + 0.05);
  return f;
}
const VOICES = {
  kick(a, t, v) {
    const o = a.ctx.createOscillator(), g = envGain(a, t, 0.95 * v, 0.3);
    o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    o.connect(g); g.connect(a.bus); o.start(t); o.stop(t + 0.36);
  },
  snare(a, t, v) {
    const g = envGain(a, t, 0.5 * v, 0.15);
    noiseSrc(a, t, 0.18, 'highpass', 1300).connect(g); g.connect(a.bus);
    const o = a.ctx.createOscillator(), g2 = envGain(a, t, 0.3 * v, 0.09);
    o.type = 'triangle'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    o.connect(g2); g2.connect(a.bus); o.start(t); o.stop(t + 0.14);
  },
  clap(a, t, v) {
    for (const [dt, d] of [[0, 0.02], [0.012, 0.02], [0.026, 0.16]]) {
      const g = envGain(a, t + dt, 0.42 * v, d);
      noiseSrc(a, t + dt, d, 'bandpass', 1600, 0.9).connect(g); g.connect(a.bus);
    }
  },
  hat(a, t, v, open) {
    const d = open ? 0.2 : 0.04, g = envGain(a, t, (open ? 0.16 : 0.2) * v, d, 0.001);
    noiseSrc(a, t, d, 'highpass', 7500).connect(g); g.connect(a.bus);
  },
  rim(a, t, v) {
    const o = a.ctx.createOscillator(), g = envGain(a, t, 0.22 * v, 0.03, 0.001);
    o.type = 'square'; o.frequency.value = 1750;
    o.connect(g); g.connect(a.bus); o.start(t); o.stop(t + 0.05);
  },
  /** Generic pitched voice: oscillator → lowpass → ADSR gain (→ echo send). */
  note(a, t, midi, durSec, o = {}) {
    const { wave = 'triangle', gain = 0.1, cut = 2000, attack = 0.008, send = 0, detune = 0, vibrato = false, sweep = 2.2 } = o;
    const osc = a.ctx.createOscillator();
    if (wave === 'pulse') osc.setPeriodicWave(a.pulse); else osc.type = wave;
    osc.frequency.value = midiToFreq(midi);
    osc.detune.value = detune;
    const f = a.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(cut * sweep, t); f.frequency.exponentialRampToValueAtTime(cut, t + Math.min(0.2, durSec));
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain * 0.85, t + Math.max(attack, durSec * 0.7));
    g.gain.exponentialRampToValueAtTime(0.0001, t + durSec + 0.06);
    osc.connect(f); f.connect(g); g.connect(a.bus);
    if (send > 0) { const s = a.ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(a.delay); }
    if (vibrato) {
      const lfo = a.ctx.createOscillator(), lg = a.ctx.createGain();
      lfo.frequency.value = 5.5; lg.gain.value = 9;
      lfo.connect(lg); lg.connect(osc.detune); lfo.start(t); lfo.stop(t + durSec + 0.1);
    }
    osc.start(t); osc.stop(t + durSec + 0.1);
  },
  crackle(a, t) {
    const g = envGain(a, t, 0.05 + Math.random() * 0.05, 0.012, 0.001);
    noiseSrc(a, t, 0.02, 'highpass', 3000).connect(g); g.connect(a.bus);
  },
};

function playEvent(a, track, ev, t, stepDur) {
  const v = ev.vel ?? 1;
  switch (ev.inst) {
    case 'kick': return VOICES.kick(a, t, v);
    case 'snare': return VOICES.snare(a, t, v);
    case 'clap': return VOICES.clap(a, t, v);
    case 'hat': return VOICES.hat(a, t, v, false);
    case 'ohat': return VOICES.hat(a, t, v, true);
    case 'rim': return VOICES.rim(a, t, v);
    case 'bass': return VOICES.note(a, t, ev.midi, ev.dur * stepDur * 0.92, { wave: track.bassWave, gain: track.bassGain ?? 0.4, cut: track.bassCut ?? 500, sweep: 3 });
    case 'chord':
      for (const [i, m] of ev.notes.entries())
        VOICES.note(a, t, m, ev.dur * stepDur * 0.95, {
          wave: track.chordWave, gain: (track.chordGain ?? 0.08) * (ev.notes.length > 1 ? 1 : 1.6), cut: track.chordCut ?? 1600,
          attack: track.chordSlow ? 0.35 : 0.01, detune: i % 2 ? 7 : -5, sweep: track.chordSlow ? 1.2 : 2.2,
        });
      return undefined;
    case 'lead': return VOICES.note(a, t, ev.midi, ev.dur * stepDur * 0.95, { wave: track.leadWave, gain: track.leadGain ?? 0.1, cut: 3200, send: track.echo ?? 0, vibrato: track.vibrato, attack: 0.01 });
  }
  return undefined;
}

// --------------------------------------------------------------------------------------------------
// Note particle sprites (pixel notes)
// --------------------------------------------------------------------------------------------------
const GLYPHS = [
  ['...XX.', '...X.X', '...X..', '...X..', '...X..', 'XX.X..', 'XXXX..', '.XX...'],
  ['..XXXXXX', '..XXXXXX', '..X....X', '..X....X', '..X....X', 'XXX..XXX', 'XXX..XXX', '.X....X.'],
];
const NOTE_COLORS = ['#ff6fb9', '#62e3ff', '#ffd27a', '#b48cff', '#8cf7a8', '#ffffff'];
const noteCache = new Map();
function noteCanvas(gl, color) {
  const key = gl + color;
  let c = noteCache.get(key);
  if (!c) {
    const rows = GLYPHS[gl];
    const b = createBuffer(rows[0].length + 2, rows.length + 2);
    rows.forEach((r, j) => [...r].forEach((ch, i) => ch === 'X' && dot(b, i + 1, j + 1, color)));
    outlineSilhouette(b, INK);
    c = toCanvas(b);
    noteCache.set(key, c);
  }
  return c;
}
const NOTE_LIFE = 2.2; // seconds
const NOTE_FADE = 1.9;

// --------------------------------------------------------------------------------------------------
export function install(game) {
  const LS_VOL = 'concord.pixel.musicVolume';
  let volume = 0.7;
  try { const v = parseFloat(localStorage.getItem(LS_VOL)); if (v >= 0 && v <= 1) volume = v; } catch { /* no storage */ }

  const muted = {}; // roomId → true when the speaker is off (default for every room but 'music')
  const beat = { pulse: 0, snare: 0, step: 0, bar: 0, loop: 0, count: 0, bpm: 0, lead: 0 };
  const queue = [];
  const seq = { track: null, loop: 0, step: 0, nextTime: 0, endTime: 0, done: true, vis: [], played: 0 };
  let audio = null, fclock = 0, lastMode = 'fake', lastGain = -1, autoDj = false, lastChip = '';
  let speakersSynced = false;
  const fakeSpec = [];
  const ledCache = {};

  const running = () => audio && audio.ctx.state === 'running';
  const now = () => (running() ? audio.ctx.currentTime : fclock);
  const latency = () => (running() ? (audio.ctx.baseLatency || 0) + (audio.ctx.outputLatency || 0) : 0);
  const ensureAudio = () => {
    if (!audio) { try { audio = makeAudio(); } catch { audio = null; } }
    if (audio && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    return audio;
  };
  const unlock = () => { ensureAudio(); };
  game.events?.on('audio:unlock', unlock);
  for (const ev of ['pointerdown', 'keydown']) globalThis.addEventListener?.(ev, unlock, { passive: true });

  function startTrack(track) {
    seq.track = track; seq.loop = 0; seq.step = 0; seq.done = false; seq.vis.length = 0; seq.played = 0;
    seq.nextTime = now() + 0.12; seq.endTime = 0;
    beat.bpm = track.bpm;
    if (audio) audio.delay.delayTime.value = Math.min(1.4, stepDuration(track) * 3);
    game.events?.emit('music:change', { track });
  }
  function stopAll() {
    seq.track = null; seq.done = true; seq.vis.length = 0; beat.bpm = 0;
    game.events?.emit('music:change', { track: null });
  }
  function advance() {
    let next = queue.shift() ?? null;
    if (!next && autoDj) {
      const others = TRACKS.filter((t) => t !== seq.track);
      next = others[Math.floor(Math.random() * others.length)] ?? null;
    }
    if (next) startTrack(next); else stopAll();
  }

  function scheduleAhead(t0) {
    if (!seq.track || seq.done) return;
    const tr = seq.track, sd = stepDuration(tr);
    const ahead = globalThis.document?.hidden ? 1.6 : 0.45;
    let guard = 0;
    while (!seq.done && seq.nextTime < t0 + ahead && guard++ < 64) {
      const t = seq.nextTime + (seq.step & 1 ? tr.swing * sd : 0);
      const evs = eventsForStep(tr, seq.loop, seq.step);
      const item = { time: t, step: seq.step, bar: Math.floor(seq.step / 16), loop: seq.loop, kick: false, snare: false, hat: false, lead: 0, bass: false };
      for (const ev of evs) {
        if (ev.inst === 'kick') item.kick = true;
        else if (ev.inst === 'snare' || ev.inst === 'clap') item.snare = true;
        else if (ev.inst === 'hat' || ev.inst === 'ohat') item.hat = true;
        else if (ev.inst === 'lead') item.lead = ev.midi;
        else if (ev.inst === 'bass') item.bass = true;
        if (running()) playEvent(audio, tr, ev, t, sd);
      }
      if (running() && tr.crackle && Math.random() < 0.18) VOICES.crackle(audio, t + Math.random() * sd);
      seq.vis.push(item);
      seq.nextTime += sd;
      if (++seq.step >= tr.bars * 16) { seq.step = 0; if (++seq.loop >= tr.arr.length) { seq.done = true; seq.endTime = seq.nextTime; } }
    }
  }

  // ---- visuals: note particles --------------------------------------------------------------------
  game.particles?.define('note', {
    life: NOTE_LIFE,
    update(p, dt) { p.nt = (p.nt || 0) + dt; },
    draw(ctx, p) {
      const t = p.nt || 0;
      const a = Math.max(0, 1 - t / NOTE_FADE) * (p.a0 ?? 1) * Math.min(1, t * 6);
      if (a <= 0.02) return;
      const img = noteCanvas(p.gl ?? 0, p.col ?? '#ffffff');
      const x = Math.round(p.x + Math.sin((p.ph ?? 0) + t * 3.1) * (p.sway ?? 5));
      const y = Math.round(p.y - t * (p.rise ?? 16));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, x - (img.width >> 1), y - img.height);
      ctx.restore();
    },
  });
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function emitNotes(strong) {
    const v = game.view, rooms = game.map?.rooms ?? [];
    for (const room of rooms) {
      for (const p of room.build?.props ?? []) {
        if (!p.speaker && !p.bigSpeaker) continue;
        const w = p.sprite?.width ?? 12;
        const x = room.x + p.x + w / 2, y = room.y + p.y + (p.bigSpeaker ? 6 : 2);
        if (v && (x < v.x - 40 || x > v.x + v.w + 40 || y < v.y - 20 || y > v.y + v.h + 60)) continue;
        const on = p.bigSpeaker || audible(room.id);
        const prob = p.bigSpeaker ? (strong ? 0.9 : 0.35) : on ? (strong ? 0.8 : 0.3) : (strong ? 0.12 : 0.04);
        if (Math.random() > prob) continue;
        game.particles.emit('note', x + (Math.random() - 0.5) * (w * 0.6), y, {
          gl: Math.random() < 0.5 ? 0 : 1, col: pick(NOTE_COLORS), a0: on ? 1 : 0.4,
          ph: Math.random() * 6.3, sway: 3 + Math.random() * 5, rise: 12 + Math.random() * 12,
        });
      }
    }
  }

  // ---- speakers -------------------------------------------------------------------------------------
  const audible = (id) => id === 'music' || muted[id] === false;
  const ledSprite = (on) => (ledCache[on] ??= speakerSprite({ on }));
  function syncSpeakers() {
    for (const room of game.map?.rooms ?? [])
      for (const p of room.build?.props ?? []) if (p.speaker) p.sprite = ledSprite(audible(room.id));
  }
  game.interactions?.on('speaker:toggle', (g, prop, room) => {
    const id = room?.id ?? g.currentRoom;
    if (id === 'music') { g.ui?.toast('A caixa da Sala de Música está sempre ligada.'); return; }
    ensureAudio();
    muted[id] = audible(id);
    syncSpeakers();
    const on = muted[id] === false;
    g.ui?.toast(on ? (api.playing ? 'Caixa de som ligada.' : 'Caixa de som ligada. Nada tocando: use a Mesa de DJ.') : 'Caixa de som desligada.');
  });

  // ---- main loop --------------------------------------------------------------------------------------
  game.events?.on('tick', (e) => {
    const dt = Math.min(0.1, e?.dt ?? game.dt ?? 1 / 60);
    fclock += dt;
    if (!speakersSynced) { syncSpeakers(); speakersSynced = true; }
    const mode = running() ? 'audio' : 'fake';
    if (mode !== lastMode) { lastMode = mode; seq.vis.length = 0; seq.nextTime = now() + 0.05; }
    const t = now();
    scheduleAhead(t);
    const lat = latency();
    while (seq.vis.length && seq.vis[0].time <= t - lat) {
      const it = seq.vis.shift();
      seq.played++;
      beat.step = it.step; beat.bar = it.bar; beat.loop = it.loop; beat.count++;
      if (it.kick) beat.pulse = 1; else if (it.step % 4 === 0) beat.pulse = Math.max(beat.pulse, 0.6);
      if (it.snare) beat.snare = 1;
      if (it.lead) beat.lead = 1;
      if (it.step % 2 === 0) emitNotes(it.kick || it.step % 4 === 0);
    }
    beat.pulse = Math.max(0, beat.pulse - dt * 4.5);
    beat.snare = Math.max(0, beat.snare - dt * 6);
    beat.lead = Math.max(0, beat.lead - dt * 5);
    if (seq.track && seq.done && !seq.vis.length && t >= seq.endTime - lat) advance();

    // room-dependent volume with a smooth fade
    if (audio) {
      const target = api.playing && audible(game.currentRoom) ? volume * volume : 0;
      if (Math.abs(target - lastGain) > 1e-4) {
        audio.room.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.2);
        lastGain = target;
      }
    }
    const chip = seq.track ? `♪ ${seq.track.name}` : '';
    if (chip !== lastChip) { lastChip = chip; game.hud?.setStatus('music', chip || null); }
  });

  const api = {
    tracks: TRACKS,
    queue,
    beat,
    get nowPlaying() { return seq.track; },
    get playing() { return !!seq.track; },
    get volume() { return volume; },
    set volume(v) { volume = Math.max(0, Math.min(1, v)); lastGain = -1; try { localStorage.setItem(LS_VOL, String(volume)); } catch { /* ignore */ } },
    get autoDj() { return autoDj; },
    set autoDj(v) { autoDj = !!v; if (autoDj && !seq.track) advance(); },
    add(trackId) {
      const tr = trackById(trackId);
      if (!tr) return false;
      ensureAudio();
      if (!seq.track) startTrack(tr); else { queue.push(tr); game.events?.emit('music:change', { track: seq.track }); }
      return true;
    },
    remove(i) { if (i >= 0 && i < queue.length) queue.splice(i, 1); },
    clear() { queue.length = 0; },
    skip() { if (seq.track) advance(); },
    isRoomAudible: audible,
    toggleRoom(id) {
      if (id === 'music') return true;
      muted[id] = audible(id);
      syncSpeakers();
      return muted[id] === false;
    },
    elapsed() { return seq.track ? Math.min(trackDuration(seq.track), seq.played * stepDuration(seq.track)) : 0; },
    duration() { return seq.track ? trackDuration(seq.track) : 0; },
    /** n spectrum bands in 0..1 (real analyser when audio runs, a beat-driven fake otherwise). */
    spectrum(n = 16) {
      const out = new Array(n).fill(0);
      if (!seq.track) return out;
      if (running()) {
        audio.analyser.getByteFrequencyData(audio.freq);
        const bins = audio.freq.length;
        for (let i = 0; i < n; i++) {
          const lo = Math.floor(Math.pow(i / n, 2) * bins * 0.6), hi = Math.max(lo + 1, Math.floor(Math.pow((i + 1) / n, 2) * bins * 0.6));
          let s = 0; for (let k = lo; k < hi; k++) s += audio.freq[k];
          out[i] = Math.min(1, (s / (hi - lo) / 255) * 1.35);
        }
        return out;
      }
      for (let i = 0; i < n; i++) {
        const target = beat.pulse * (1 - (i / n) * 0.6) * (0.6 + 0.4 * Math.sin(fclock * 9 + i * 1.7)) + beat.snare * (i / n) * 0.5 + 0.08;
        fakeSpec[i] = (fakeSpec[i] ?? 0) * 0.6 + target * 0.4;
        out[i] = Math.min(1, fakeSpec[i]);
      }
      return out;
    },
  };
  game.music = api;
  return api;
}
