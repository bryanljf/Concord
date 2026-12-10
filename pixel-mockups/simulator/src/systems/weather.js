// Weather: a shared sky for every window (see src/world/props/window.js). Pure state + a tick-driven
// updater; NO indicator anywhere (no toast, no HUD chip, no sound): it only changes what the windows show.
//
//   game.weather = { raining, rainUntil (epoch ms), intensity (0..1, eased ~10 s), clouds[],
//                    startRain(ms), stopRain() }
//
// Clouds are a pure function of game.time (cloudX), so every window shows the same moving sky.

/** Width of the wrap-around sky strip, px. A cloud is drawn at cloudX(c, t) - CLOUD_PAD. */
export const CLOUD_SPAN = 130;
export const CLOUD_PAD = 34;

const RAIN_MS = 10 * 60 * 1000;
const FADE_S = 10;
const CHECK_S = 60;
const RAIN_CHANCE = 1 / 22; // per minute -> about one shower every ~22 min

/** Base clouds always float; storm clouds only fade in while it rains (heavier, darker sky). */
export const CLOUDS = [
  { x0: 8, y: 3, speed: 2.6, kind: 'm', storm: false },
  { x0: 62, y: 10, speed: 1.5, kind: 'l', storm: false },
  { x0: 104, y: 1, speed: 3.3, kind: 's', storm: false },
  { x0: 38, y: 7, speed: 2.1, kind: 's', storm: false },
  { x0: 22, y: 1, speed: 1.9, kind: 'l', storm: true },
  { x0: 88, y: 5, speed: 1.3, kind: 'l', storm: true },
];

/** Horizontal draw position (before subtracting CLOUD_PAD) of cloud c at world time t (seconds). */
export const cloudX = (c, t) => (((c.x0 + t * c.speed) % CLOUD_SPAN) + CLOUD_SPAN) % CLOUD_SPAN;

export function createWeather() {
  const w = {
    raining: false,
    rainUntil: 0,
    intensity: 0,
    clouds: CLOUDS.map((c) => ({ ...c })),
    startRain(ms = RAIN_MS) { w.raining = true; w.rainUntil = Date.now() + ms; },
    stopRain() { w.raining = false; w.rainUntil = 0; },
    _acc: 0,
    update(dt) {
      if (w.raining && Date.now() >= w.rainUntil) w.raining = false;
      const target = w.raining ? 1 : 0;
      const step = dt / FADE_S;
      w.intensity = w.intensity < target ? Math.min(target, w.intensity + step) : Math.max(target, w.intensity - step);
      w._acc += dt;
      if (w._acc >= CHECK_S) {
        w._acc -= CHECK_S;
        if (!w.raining && Math.random() < RAIN_CHANCE) w.startRain(RAIN_MS);
      }
    },
  };
  return w;
}

export function install(game) {
  const w = createWeather();
  game.weather = w;
  game.events.on('tick', ({ dt }) => w.update(dt));
}
