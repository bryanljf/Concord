// Fake "lives" for the TV room: four procedurally animated 320x180 canvases (racing game, FPS corridor,
// blocky sandbox, webcam "just chatting"). game.streams = { list, toggleWatch(id), watched() }.
// Each stream: { id, title, user, canvas, watched, pixels() } where pixels() returns the current frame
// as ImageData-like { width, height, data } (cached per redraw) for the pixelated TV screen.

export const STREAM_W = 320;
export const STREAM_H = 180;
const FPS = 15;

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------------------------------------
// 1. Racing game (pseudo-3D road, scanline by scanline)
function drawRacing(ctx, t) {
  const W = STREAM_W, H = STREAM_H, HZ = 88;
  const sky = ctx.createLinearGradient(0, 0, 0, HZ);
  sky.addColorStop(0, '#2b5fc2');
  sky.addColorStop(0.6, '#e0788a');
  sky.addColorStop(1, '#ffc27a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HZ + 1);
  ctx.fillStyle = '#ffe9a0';
  ctx.beginPath(); ctx.arc(236, 74, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath(); ctx.arc(231, 69, 8, 0, Math.PI * 2); ctx.fill();
  const curve = Math.sin(t * 0.45) * 0.9 + Math.sin(t * 0.17) * 0.4;
  // mountains (parallax with the curve)
  for (const [col, amp, base, sp] of [['#6b3f7e', 16, 70, 0.5], ['#3d2459', 22, 80, 1]]) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, HZ + 1);
    for (let x = 0; x <= W; x += 8) {
      const wx = x + curve * 40 * sp + t * 3 * sp;
      ctx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(wx * 0.045)) * (0.6 + 0.4 * Math.sin(wx * 0.013 + 1)));
    }
    ctx.lineTo(W, HZ + 1); ctx.fill();
  }
  // road
  for (let y = HZ; y < H; y++) {
    const p = (y - HZ) / (H - HZ);
    const z = 1 / (p + 0.04);
    const stripe = Math.floor(z * 1.6 - t * 14) & 1;
    const cx = W / 2 + curve * Math.pow(1 - p, 2) * 150;
    const rw = 14 + p * 190;
    ctx.fillStyle = stripe ? '#c88a3a' : '#d49a48'; // desert sand
    ctx.fillRect(0, y, W, 1);
    ctx.fillStyle = stripe ? '#d8302f' : '#f2f2f2'; // rumble strips
    ctx.fillRect(cx - rw * 1.18, y, rw * 2.36, 1);
    ctx.fillStyle = stripe ? '#58585f' : '#62626a';
    ctx.fillRect(cx - rw, y, rw * 2, 1);
    if (stripe) { ctx.fillStyle = '#f4f0d8'; ctx.fillRect(cx - rw * 0.02 - 0.5, y, rw * 0.04 + 1, 1); }
    // roadside cacti every few segments
    if (stripe && (Math.floor(z * 1.6 - t * 14) % 6 === 0)) {
      ctx.fillStyle = '#2f7a3a';
      const s = 2 + p * 14;
      ctx.fillRect(cx - rw * 1.5, y - s * 2, s, s * 2);
      ctx.fillRect(cx + rw * 1.45, y - s * 2, s, s * 2);
    }
  }
  // rival car in the distance
  const rp = 0.3 + 0.05 * Math.sin(t * 0.9);
  const ry = HZ + rp * (H - HZ);
  const rcx = W / 2 + curve * Math.pow(1 - rp, 2) * 150 + Math.sin(t * 0.6) * 10;
  const rs = 0.3 + rp * 0.9;
  ctx.fillStyle = '#1d4f9c'; ctx.fillRect(rcx - 12 * rs, ry - 9 * rs, 24 * rs, 9 * rs);
  ctx.fillStyle = '#9fd0ff'; ctx.fillRect(rcx - 8 * rs, ry - 13 * rs, 16 * rs, 5 * rs);
  ctx.fillStyle = '#ff4040'; ctx.fillRect(rcx - 11 * rs, ry - 6 * rs, 4 * rs, 2 * rs); ctx.fillRect(rcx + 7 * rs, ry - 6 * rs, 4 * rs, 2 * rs);
  // player car from behind
  const sway = Math.sin(t * 2.2) * 3 - curve * 6;
  const px = W / 2 + sway, py = 160;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(px - 30, py + 14, 60, 5);
  ctx.fillStyle = '#16141c'; ctx.fillRect(px - 29, py + 2, 12, 15); ctx.fillRect(px + 17, py + 2, 12, 15);
  ctx.fillStyle = '#d9322e'; ctx.fillRect(px - 26, py - 6, 52, 20);
  ctx.fillStyle = '#f2584a'; ctx.fillRect(px - 26, py - 6, 52, 3);
  ctx.fillStyle = '#8f1d22'; ctx.fillRect(px - 26, py + 10, 52, 4);
  ctx.fillStyle = '#2a2433'; ctx.fillRect(px - 17, py - 15, 34, 10);
  ctx.fillStyle = '#7ec2ee'; ctx.fillRect(px - 15, py - 13, 30, 6);
  ctx.fillStyle = '#ffd34d'; ctx.fillRect(px - 24, py - 2, 9, 4); ctx.fillRect(px + 15, py - 2, 9, 4);
  ctx.fillStyle = '#f4f4f4'; ctx.fillRect(px - 5, py + 3, 10, 4);
  // HUD
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(8, 8, 74, 22); ctx.fillRect(W - 66, 8, 58, 22);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 14px monospace'; ctx.textBaseline = 'top';
  ctx.fillText(`${Math.round(168 + 30 * Math.sin(t * 0.8))} km/h`, 12, 11);
  ctx.fillStyle = '#ffd34d'; ctx.fillText('1º / 6', W - 60, 11);
  ctx.fillStyle = '#fff'; ctx.font = '10px monospace';
  ctx.fillText(`VOLTA 2/3  ${(t % 60).toFixed(1)}s`, 12, 32);
}

// ------------------------------------------------------------------------------------------------
// 2. FPS corridor (perspective tunnel, enemy, muzzle flash, HUD)
function drawFps(ctx, t) {
  const W = STREAM_W, H = STREAM_H;
  const vx = W / 2 + Math.sin(t * 0.7) * 14, vy = H / 2 - 4 + Math.sin(t * 1.3) * 3;
  ctx.fillStyle = '#07080d'; ctx.fillRect(0, 0, W, H);
  const frac = (t * 1.6) % 1;
  const seg = Math.floor(t * 1.6);
  const rect = (z) => { const s = 1 / z; return { l: vx - 190 * s, r: vx + 190 * s, tp: vy - 120 * s, b: vy + 100 * s }; };
  for (let k = 16; k >= 1; k--) {
    const a = rect(k - frac + 0.3), b = rect(k + 1 - frac + 0.3);
    const idx = k + seg;
    const fog = clamp(1 - k / 16, 0.08, 1);
    const shade = (r, g, bl, m = 1) => `rgb(${Math.round(r * fog * m)},${Math.round(g * fog * m)},${Math.round(bl * fog * m)})`;
    const quad = (p, q, r, s, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.lineTo(s[0], s[1]); ctx.closePath(); ctx.fill(); };
    const alt = idx % 2 === 0;
    quad([b.l, b.tp], [b.r, b.tp], [a.r, a.tp], [a.l, a.tp], shade(70, 80, 100, alt ? 1 : 0.8)); // ceiling
    quad([b.l, b.b], [b.r, b.b], [a.r, a.b], [a.l, a.b], shade(58, 54, 60, alt ? 1 : 0.75)); // floor
    quad([b.l, b.tp], [b.l, b.b], [a.l, a.b], [a.l, a.tp], shade(86, 98, 120, alt ? 1 : 0.82)); // left wall
    quad([b.r, b.tp], [b.r, b.b], [a.r, a.b], [a.r, a.tp], shade(86, 98, 120, alt ? 1 : 0.82)); // right wall
    if (idx % 3 === 0) { // ceiling light
      const s1 = rect(k - frac + 0.3 + 0.35), s2 = rect(k - frac + 0.3 + 0.65);
      quad([s2.l * 0.2 + s2.r * 0.8 - (s2.r - s2.l) * 0.3, s2.tp], [s2.r * 0.8 + s2.l * 0.2, s2.tp], [s1.r * 0.8 + s1.l * 0.2, s1.tp], [s1.l * 0.2 + s1.r * 0.8 - (s1.r - s1.l) * 0.3, s1.tp], shade(255, 250, 200, 1.6));
    }
    if (idx % 4 === 1) { // red emergency stripe
      ctx.fillStyle = shade(230, 40, 50, 1);
      const midY = (a.tp + a.b) / 2, midY2 = (b.tp + b.b) / 2;
      quad([a.l, midY - 3 / (k - frac + 1)], [a.l, midY + 3 / (k - frac + 1)], [b.l, midY2 + 3 / (k + 1 - frac + 1)], [b.l, midY2 - 3 / (k + 1 - frac + 1)], shade(230, 40, 50, 1));
    }
  }
  // enemy
  const ez = 5.5 + Math.sin(t * 0.8) * 1.6;
  const es = 1 / ez * 4;
  const ex = vx + Math.sin(t * 1.1) * 26 * es, ey = vy + 100 / ez;
  const eh = 70 * es;
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(ex - 14 * es, ey - 2, 28 * es, 4 * es);
  ctx.fillStyle = '#2d3b22'; ctx.fillRect(ex - 9 * es, ey - eh * 0.45, 7 * es, eh * 0.45); ctx.fillRect(ex + 2 * es, ey - eh * 0.45, 7 * es, eh * 0.45);
  ctx.fillStyle = '#49603a'; ctx.fillRect(ex - 13 * es, ey - eh * 0.85, 26 * es, eh * 0.42);
  ctx.fillStyle = '#7d9a56'; ctx.fillRect(ex - 8 * es, ey - eh, 16 * es, eh * 0.18);
  ctx.fillStyle = '#ff2a2a'; ctx.fillRect(ex - 5 * es, ey - eh * 0.94, 3 * es, 2 * es); ctx.fillRect(ex + 2 * es, ey - eh * 0.94, 3 * es, 2 * es);
  ctx.fillStyle = '#222'; ctx.fillRect(ex + 8 * es, ey - eh * 0.75, 13 * es, 4 * es);
  const flash = (t % 2.4) < 0.12;
  // viewmodel gun
  const bob = Math.sin(t * 6) * 2;
  ctx.fillStyle = '#26262e'; ctx.fillRect(W / 2 + 36, H - 56 + bob, 46, 56);
  ctx.fillStyle = '#3d3d49'; ctx.fillRect(W / 2 + 36, H - 56 + bob, 46, 8);
  ctx.fillStyle = '#16161c'; ctx.fillRect(W / 2 + 54, H - 70 + bob, 12, 16);
  ctx.fillStyle = '#8f6a45'; ctx.fillRect(W / 2 + 28, H - 28 + bob, 62, 28);
  if (flash) {
    ctx.fillStyle = '#fff3a8'; ctx.beginPath(); ctx.arc(W / 2 + 60, H - 78 + bob, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9a2e'; ctx.beginPath(); ctx.arc(W / 2 + 60, H - 78 + bob, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,160,0.18)'; ctx.fillRect(0, 0, W, H);
  }
  // crosshair
  ctx.fillStyle = '#7dff9a';
  ctx.fillRect(W / 2 - 1, H / 2 - 9, 2, 5); ctx.fillRect(W / 2 - 1, H / 2 + 4, 2, 5);
  ctx.fillRect(W / 2 - 9, H / 2 - 1, 5, 2); ctx.fillRect(W / 2 + 4, H / 2 - 1, 5, 2);
  // HUD
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(8, H - 30, 82, 22); ctx.fillRect(W - 96, H - 30, 88, 22);
  ctx.font = 'bold 13px monospace'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#ff5d5d'; ctx.fillText(`+ ${87 - Math.floor(t % 6)}`, 14, H - 26);
  ctx.fillStyle = '#ffd34d'; ctx.fillText(`${24 - Math.floor((t * 1.5) % 24)}/90`, W - 90, H - 26);
  ctx.fillStyle = '#fff'; ctx.font = '10px monospace'; ctx.fillText(`ABATES ${12 + Math.floor(t / 7)}`, W - 80, 8);
}

// ------------------------------------------------------------------------------------------------
// 3. Blocky sandbox (side view, scrolling world)
function drawSandbox(ctx, t) {
  const W = STREAM_W, H = STREAM_H, B = 16;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#6db6ff'); sky.addColorStop(1, '#cfeaff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff3a0'; ctx.fillRect(40, 18, 26, 26); ctx.fillStyle = '#fffbd0'; ctx.fillRect(44, 22, 18, 18);
  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 110 - t * 7) % 440 + 440) % 440 - 60, cy = 20 + (i % 2) * 26 + i * 4;
    ctx.fillRect(cx, cy, 44, 10); ctx.fillRect(cx + 8, cy - 8, 26, 10); ctx.fillRect(cx + 30, cy - 3, 20, 8);
  }
  const sx = t * 26;
  const col0 = Math.floor(sx / B);
  const height = (i) => 4 + Math.round(2.2 * Math.sin(i * 0.33) + 1.6 * Math.sin(i * 0.87 + 1.3) + hash(i) * 1.2);
  const palette = {
    grass: ['#5fbf4a', '#4aa03a', '#376f2a'], dirt: ['#9b6a3f', '#85572f', '#5f3d20'], stone: ['#8d8f95', '#76787e', '#55575c'],
    log: ['#7a5230', '#63421f', '#3c2812'], leaf: ['#3f9a3a', '#2f7a2c', '#215a20'],
  };
  const block = (x, y, kind) => {
    const c = palette[kind];
    ctx.fillStyle = c[0]; ctx.fillRect(x, y, B, B);
    ctx.fillStyle = c[1]; ctx.fillRect(x, y + B - 3, B, 3); ctx.fillRect(x + B - 3, y, 3, B);
    ctx.fillStyle = c[2]; ctx.fillRect(x, y + B - 1, B, 1); ctx.fillRect(x + B - 1, y, 1, B);
    if (kind === 'grass') { ctx.fillStyle = '#7ad45c'; ctx.fillRect(x, y, B, 3); }
    if (kind === 'stone') { ctx.fillStyle = '#9a9ca3'; ctx.fillRect(x + 2, y + 2, 4, 3); }
  };
  for (let c = 0; c <= W / B + 1; c++) {
    const i = col0 + c, x = c * B - (sx % B);
    const h = height(i), top = H - 22 - h * B;
    for (let r = 0; r * B + top < H; r++) {
      const kind = r === 0 ? 'grass' : r < 3 ? 'dirt' : 'stone';
      block(x, top + r * B, kind);
      if (kind === 'stone' && hash(i * 7 + r) > 0.9) { ctx.fillStyle = hash(i + r) > 0.5 ? '#4de0e0' : '#ffd34d'; ctx.fillRect(x + 5, top + r * B + 5, 5, 5); }
    }
    if (hash(i * 3.3) > 0.82) { // tree
      for (let k = 1; k <= 4; k++) block(x, top - k * B, 'log');
      for (let lx = -1; lx <= 1; lx++) for (let ly = 0; ly < 2; ly++) block(x + lx * B, top - (5 + ly) * B, 'leaf');
      block(x, top - 7 * B, 'leaf');
    }
  }
  // the player, walking
  const pxCol = Math.floor((sx + 130) / B);
  const gy = H - 22 - height(pxCol) * B;
  const step = Math.sin(t * 9) * 4, px = 126;
  ctx.fillStyle = '#2e4fa3'; ctx.fillRect(px + 2 + step, gy - 14, 5, 14); ctx.fillRect(px + 8 - step, gy - 14, 5, 14);
  ctx.fillStyle = '#26a0a0'; ctx.fillRect(px, gy - 28, 14, 14);
  ctx.fillStyle = '#e0b088'; ctx.fillRect(px + 1, gy - 28 - 13, 12, 13);
  ctx.fillStyle = '#4a3220'; ctx.fillRect(px + 1, gy - 41, 12, 4);
  ctx.fillStyle = '#222'; ctx.fillRect(px + 8, gy - 36, 2, 2); ctx.fillRect(px + 4, gy - 36, 2, 2);
  ctx.fillStyle = '#e0b088'; ctx.fillRect(px + 12 + Math.sin(t * 9) * 2, gy - 26, 4, 10);
  // hotbar
  for (let i = 0; i < 9; i++) {
    const x = 88 + i * 16, sel = i === Math.floor(t / 2) % 9;
    ctx.fillStyle = 'rgba(30,30,36,0.78)'; ctx.fillRect(x, H - 18, 15, 15);
    ctx.strokeStyle = sel ? '#ffffff' : '#555'; ctx.lineWidth = sel ? 2 : 1; ctx.strokeRect(x + 0.5, H - 17.5, 14, 14);
    if (i < 5) { ctx.fillStyle = ['#5fbf4a', '#9b6a3f', '#8d8f95', '#7a5230', '#3f9a3a'][i]; ctx.fillRect(x + 4, H - 14, 8, 8); }
  }
  ctx.fillStyle = '#fff'; ctx.font = 'bold 10px monospace'; ctx.textBaseline = 'top';
  ctx.fillText(`X: ${Math.round(sx / 4)}  Y: ${64 + height(pxCol)}`, 6, 6);
}

// ------------------------------------------------------------------------------------------------
// 4. "Just chatting" webcam scene with a face
const PHRASES = ['ai gente, vocês não vão acreditar', 'bora jogar mais tarde?', 'tô com sono kkkkk', 'mandem salve no chat!', 'cadê o café, meu deus'];
function drawChat(ctx, t) {
  const W = STREAM_W, H = STREAM_H;
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#2d2147'); wall.addColorStop(1, '#40305f');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
  // LED strip along the top, pulsing
  const pulse = 0.65 + 0.35 * Math.sin(t * 2);
  const led = ctx.createLinearGradient(0, 0, W, 0);
  led.addColorStop(0, `rgba(255,70,170,${pulse})`); led.addColorStop(0.5, `rgba(120,90,255,${pulse})`); led.addColorStop(1, `rgba(60,220,255,${pulse})`);
  ctx.fillStyle = led; ctx.fillRect(0, 0, W, 5);
  const glow = ctx.createLinearGradient(0, 5, 0, 60);
  glow.addColorStop(0, `rgba(180,110,255,${0.28 * pulse})`); glow.addColorStop(1, 'rgba(180,110,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 5, W, 55);
  // shelf with books and a plant (right)
  ctx.fillStyle = '#5a3922'; ctx.fillRect(228, 44, 84, 4); ctx.fillRect(228, 92, 84, 4);
  const cols = ['#b54038', '#3f7bb5', '#5a9640', '#d0b25f', '#7d50a3'];
  for (let i = 0; i < 12; i++) { const h = 22 + (i % 3) * 5; ctx.fillStyle = cols[i % 5]; ctx.fillRect(232 + i * 6, 44 - h, 5, h); }
  ctx.fillStyle = '#c4bcae'; ctx.fillRect(284, 78, 14, 14); ctx.fillStyle = '#4b9550'; ctx.beginPath(); ctx.arc(291, 72, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#77bd68'; ctx.beginPath(); ctx.arc(288, 69, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e3d8'; ctx.fillRect(236, 64, 22, 28); ctx.fillStyle = '#e0308f'; ctx.fillRect(239, 67, 16, 22); // poster
  // body
  const bob = Math.sin(t * 1.7) * 1.5 + Math.sin(t * 5.3) * 0.6;
  const cx = W / 2 - 14 + Math.sin(t * 0.6) * 4, cy = 82 + bob;
  ctx.fillStyle = '#d9577d';
  ctx.beginPath(); ctx.ellipse(cx, H + 6, 78, 56, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ee7596'; ctx.beginPath(); ctx.ellipse(cx - 12, H - 40, 44, 22, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#b8964a'; ctx.fillRect(cx - 14, cy + 38, 3, 20); ctx.fillRect(cx + 11, cy + 38, 3, 20); // hoodie strings
  ctx.fillStyle = '#e0b490'; ctx.fillRect(cx - 9, cy + 28, 18, 16);
  // hair back
  ctx.fillStyle = '#3a2418'; ctx.beginPath(); ctx.ellipse(cx, cy - 2, 39, 41, 0, 0, Math.PI * 2); ctx.fill();
  // head
  ctx.fillStyle = '#eec3a0'; ctx.beginPath(); ctx.ellipse(cx, cy + 4, 32, 36, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d99f80'; ctx.beginPath(); ctx.ellipse(cx + 18, cy + 12, 12, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#eec3a0'; ctx.beginPath(); ctx.ellipse(cx - 4, cy + 4, 29, 35, 0, 0, Math.PI * 2); ctx.fill();
  // fringe
  ctx.fillStyle = '#3a2418';
  ctx.beginPath(); ctx.moveTo(cx - 36, cy - 4); ctx.quadraticCurveTo(cx - 20, cy - 52, cx + 20, cy - 36); ctx.quadraticCurveTo(cx + 36, cy - 28, cx + 34, cy - 4);
  ctx.quadraticCurveTo(cx + 12, cy - 22, cx - 4, cy - 14); ctx.quadraticCurveTo(cx - 16, cy - 6, cx - 36, cy - 4); ctx.fill();
  // ears + headset
  ctx.strokeStyle = '#22222c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy - 4, 41, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  ctx.fillStyle = '#22222c'; ctx.fillRect(cx - 41, cy + 2, 9, 20); ctx.fillRect(cx + 33, cy + 2, 9, 20);
  ctx.fillStyle = '#e0308f'; ctx.fillRect(cx - 40, cy + 6, 4, 12);
  ctx.strokeStyle = '#22222c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 36, cy + 22); ctx.quadraticCurveTo(cx - 34, cy + 40, cx - 14, cy + 36); ctx.stroke();
  ctx.fillStyle = '#22222c'; ctx.fillRect(cx - 17, cy + 33, 8, 6);
  // eyes (blink every ~3.7 s), brows
  const blink = (t % 3.7) < 0.14;
  const talk = (Math.sin(t * 11) * 0.5 + 0.5) * (Math.sin(t * 1.3) > -0.3 ? 1 : 0.15);
  for (const ex of [cx - 14, cx + 14]) {
    ctx.fillStyle = '#fff';
    if (blink) { ctx.fillStyle = '#3a2418'; ctx.fillRect(ex - 7, cy + 4, 14, 2); }
    else {
      ctx.beginPath(); ctx.ellipse(ex, cy + 4, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2a1c'; ctx.beginPath(); ctx.arc(ex + Math.sin(t * 0.9) * 2, cy + 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(ex + Math.sin(t * 0.9) * 2 - 1, cy + 2, 2, 2);
    }
    ctx.fillStyle = '#3a2418'; ctx.fillRect(ex - 8, cy - 8 - talk * 2, 16, 3);
  }
  ctx.fillStyle = '#e8a090'; ctx.beginPath(); ctx.ellipse(cx - 22, cy + 18, 7, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx + 22, cy + 18, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
  // nose + mouth
  ctx.fillStyle = '#d99f80'; ctx.fillRect(cx - 2, cy + 9, 5, 9);
  ctx.fillStyle = '#7a2a38'; ctx.beginPath(); ctx.ellipse(cx, cy + 27, 9 + talk * 2, 2 + talk * 7, 0, 0, Math.PI * 2); ctx.fill();
  if (talk > 0.35) { ctx.fillStyle = '#fff'; ctx.fillRect(cx - 6, cy + 24, 12, 2); }
  // chat overlay (left)
  const lines = [['Jabuti', '#59d36b', 'kkkkkk'], ['PaçocaBR', '#5ad1ff', 'e o café?'], ['luzinha', '#ffb347', 'oi gente!!'], ['ZéDoBlock', '#e0308f', 'manda salve']];
  const off = Math.floor(t / 2) % lines.length;
  ctx.font = '10px sans-serif'; ctx.textBaseline = 'top';
  for (let i = 0; i < 4; i++) {
    const [n, c, m] = lines[(i + off) % lines.length];
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(6, 94 + i * 15, 94, 13);
    ctx.fillStyle = c; ctx.fillText(n, 9, 96 + i * 15);
    ctx.fillStyle = '#fff'; ctx.fillText(m, 9 + ctx.measureText(n + ' ').width, 96 + i * 15);
  }
  // subtitle
  const phrase = PHRASES[Math.floor(t / 4) % PHRASES.length] ?? '';
  ctx.font = 'bold 11px sans-serif';
  const tw = ctx.measureText(phrase).width;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(W / 2 - tw / 2 - 6, H - 20, tw + 12, 15);
  ctx.fillStyle = '#fff'; ctx.fillText(phrase, W / 2 - tw / 2, H - 18);
}

// ------------------------------------------------------------------------------------------------
const DEFS = [
  { id: 'racing', title: 'Rally nas Dunas', user: 'Paçoquinha', draw: drawRacing, watched: true },
  { id: 'fps', title: 'Corredor Zero', user: 'Capivara_Sniper', draw: drawFps, watched: false },
  { id: 'sandbox', title: 'Blocolândia', user: 'TioBlocão', draw: drawSandbox, watched: false },
  { id: 'chat', title: 'Só Conversando', user: 'Dona_Jabuticaba', draw: drawChat, watched: true },
];

/** Builds the streams object (browser only: needs document for the canvases). */
export function createStreams(events = null) {
  const list = DEFS.map((d) => {
    const canvas = document.createElement('canvas');
    canvas.width = STREAM_W;
    canvas.height = STREAM_H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let cache = null, cacheFrame = -1;
    const stream = {
      id: d.id, title: d.title, user: d.user, canvas, watched: d.watched, frame: 0,
      render(t) { ctx.save(); d.draw(ctx, t); ctx.restore(); stream.frame++; },
      pixels() {
        if (cacheFrame !== stream.frame) { cache = ctx.getImageData(0, 0, STREAM_W, STREAM_H); cacheFrame = stream.frame; }
        return cache;
      },
    };
    stream.render(1 + list_seed(d.id));
    return stream;
  });
  const api = {
    list,
    watched: () => list.filter((s) => s.watched),
    toggleWatch(id) {
      const s = list.find((x) => x.id === id);
      if (!s) return false;
      s.watched = !s.watched;
      events?.emit?.('streams:changed', { id, watched: s.watched });
      return s.watched;
    },
    get(id) { return list.find((x) => x.id === id) ?? null; },
  };
  return api;
}
const list_seed = (id) => hash(id.length * 17 + id.charCodeAt(0)) * 10;

export function install(game) {
  const streams = createStreams(game.events);
  game.streams = streams;
  let clock = 3, acc = 0;
  game.events?.on?.('tick', ({ dt }) => {
    clock += dt; acc += dt;
    if (acc < 1 / FPS) return;
    acc = acc % (1 / FPS);
    for (const s of streams.list) if (s.watched) s.render(clock);
  });
  // Unwatched streams keep a slow heartbeat so the remote's thumbnails are not frozen forever.
  let slow = 0;
  game.events?.on?.('tick', ({ dt }) => {
    slow += dt;
    if (slow < 1) return;
    slow = 0;
    for (const s of streams.list) if (!s.watched) s.render(clock);
  });
}
