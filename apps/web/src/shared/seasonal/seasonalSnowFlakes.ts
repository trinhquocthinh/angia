export type FlakeKind = 'dot' | 'star' | 'dendrite';
type FlakeTone = 1 | 2 | 3;

export type FallingFlakeConfig = {
  x: number;
  size: number;
  kind: FlakeKind;
  tone: FlakeTone;
  endY: number;
  dur: number;
  delay: number;
  sway: number;
  swayDur: number;
  swayDelay: number;
  rot: number;
  op: number;
};

export type SettlingFlakeConfig = {
  x: number;
  size: number;
  kind: FlakeKind;
  tone: FlakeTone;
  startY: number;
  dist: number;
  dur: number;
  delay: number;
  sway: number;
  rot: number;
  op: number;
};

type FallTuple = readonly [
  x: number,
  size: number,
  kind: FlakeKind,
  tone: FlakeTone,
  endY: number,
  dur: number,
  delay: number,
  sway: number,
  swayDur: number,
  swayDelay: number,
  rot: number,
  op: number,
];

type SettleTuple = readonly [
  x: number,
  size: number,
  kind: FlakeKind,
  tone: FlakeTone,
  startY: number,
  dist: number,
  dur: number,
  delay: number,
  sway: number,
  rot: number,
  op: number,
];

function toFall(items: readonly FallTuple[]): readonly FallingFlakeConfig[] {
  return items.map(([x, size, kind, tone, endY, dur, delay, sway, swayDur, swayDelay, rot, op]) => ({
    x,
    size,
    kind,
    tone,
    endY,
    dur,
    delay,
    sway,
    swayDur,
    swayDelay,
    rot,
    op,
  }));
}

function toSettle(items: readonly SettleTuple[]): readonly SettlingFlakeConfig[] {
  return items.map(([x, size, kind, tone, startY, dist, dur, delay, sway, rot, op]) => ({
    x,
    size,
    kind,
    tone,
    startY,
    dist,
    dur,
    delay,
    sway,
    rot,
    op,
  }));
}

// Mảng bông tuyết cố định cho header desktop (18 rơi + 6 đọng = 24 bông, không dùng Math.random).
export const DESKTOP_FALLING_FLAKES = toFall([
  [2.5, 14, 'dendrite', 1, 122, 7.4, -1.2, 9, 3.4, -0.5, 38, 0.9],
  [7.8, 8, 'dot', 2, 118, 6.2, -3.8, 7, 2.9, -1.1, 14, 0.84],
  [13.5, 12, 'star', 3, 124, 8.1, -5.4, 11, 3.9, -1.6, -32, 0.86],
  [19.2, 17, 'dendrite', 1, 126, 8.8, -2.1, 14, 4.2, -0.8, 46, 0.88],
  [23.6, 7, 'dot', 2, 120, 5.8, -4.6, 8, 2.7, -0.4, 12, 0.82],
  [29.8, 11, 'star', 1, 124, 7.6, -0.7, 10, 3.5, -1.4, -28, 0.82],
  [36.4, 15, 'dendrite', 3, 124, 9.0, -6.3, 13, 4.1, -2.0, 42, 0.84],
  [43.2, 6, 'dot', 1, 118, 5.5, -2.9, 7, 2.6, -0.9, 16, 0.82],
  [49.5, 13, 'star', 2, 124, 7.9, -4.1, 12, 3.7, -1.8, -36, 0.86],
  [56.8, 18, 'dendrite', 1, 126, 9.4, -1.5, 15, 4.4, -0.6, 48, 0.86],
  [63.1, 9, 'dot', 3, 120, 6.4, -5.1, 8, 3.0, -1.2, 18, 0.84],
  [67.6, 14, 'star', 1, 126, 8.0, -3.2, 11, 3.6, -2.1, -40, 0.9],
  [73.4, 7, 'dot', 2, 118, 6.0, -0.4, 7, 2.8, -0.7, 15, 0.82],
  [79.6, 16, 'dendrite', 3, 124, 8.7, -6.8, 13, 4.0, -1.5, 44, 0.86],
  [85.2, 10, 'star', 2, 122, 7.2, -2.4, 9, 3.3, -1.0, -30, 0.86],
  [90.4, 8, 'dot', 1, 118, 6.1, -4.9, 8, 2.9, -0.3, 12, 0.84],
  [94.8, 15, 'dendrite', 1, 126, 8.3, -1.8, 11, 3.8, -1.7, 36, 0.9],
  [98.1, 11, 'star', 3, 122, 7.0, -5.7, 8, 3.1, -0.6, -26, 0.88],
]);

export const DESKTOP_SETTLING_FLAKES = toSettle([
  [11.2, 12, 'star', 1, -6, 16, 6.8, -0.9, 6, 20, 0.96],
  [24.5, 14, 'dendrite', 3, -7, 18, 7.6, -3.2, 7, -24, 0.95],
  [40.8, 9, 'dot', 2, -6, 19, 6.2, -5.1, 5, 12, 0.92],
  [58.6, 13, 'dendrite', 1, -7, 17, 7.4, -2.0, 6, 22, 0.95],
  [76.2, 11, 'star', 3, -6, 17, 6.6, -4.4, 6, -18, 0.94],
  [91.4, 14, 'dendrite', 2, -7, 16, 7.8, -1.4, 7, 24, 0.96],
]);

// Mảng bông tuyết cố định cho thanh menu dưới di động (10 rơi + 4 đọng = 14 bông).
export const MOBILE_FALLING_FLAKES = toFall([
  [6, 13, 'dendrite', 1, 134, 6.8, -1.1, 8, 3.2, -0.4, 36, 0.9],
  [15, 7, 'dot', 2, 128, 5.4, -3.4, 6, 2.6, -1.0, 12, 0.84],
  [24, 11, 'star', 3, 132, 7.2, -5.2, 9, 3.5, -1.6, -30, 0.88],
  [35, 15, 'dendrite', 1, 136, 7.9, -2.0, 10, 3.8, -0.7, 42, 0.88],
  [45, 6, 'dot', 2, 126, 5.2, -4.1, 6, 2.5, -1.2, 14, 0.82],
  [56, 10, 'star', 3, 132, 6.9, -0.6, 8, 3.3, -0.9, -28, 0.86],
  [66, 16, 'dendrite', 1, 136, 8.2, -6.1, 11, 3.9, -1.8, 44, 0.88],
  [76, 8, 'dot', 2, 128, 5.8, -2.8, 7, 2.8, -0.5, 16, 0.84],
  [85, 12, 'star', 3, 134, 7.1, -4.7, 9, 3.4, -1.4, -34, 0.9],
  [93, 14, 'dendrite', 1, 136, 7.5, -1.6, 8, 3.6, -0.8, 38, 0.9],
]);

export const MOBILE_SETTLING_FLAKES = toSettle([
  [11, 11, 'star', 1, -2, 42, 6.6, -1.3, 6, 20, 0.95],
  [30, 13, 'dendrite', 3, -2, 43, 7.4, -4.2, 6, -22, 0.94],
  [49, 10, 'star', 2, -2, 24, 6.2, -2.6, 5, 18, 0.96],
  [83, 13, 'dendrite', 1, -2, 42, 7.2, -5.4, 6, -20, 0.95],
]);
