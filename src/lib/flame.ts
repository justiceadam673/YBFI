// The flame from the YBFI logo, drawn in a 100 x 170 box.
export const FLAME_WIDTH = 100;
export const FLAME_HEIGHT = 170;
export const FLAME_PATH =
  "M50 0C78 26 100 56 100 85C100 114 78 144 50 170C22 144 0 114 0 85C0 56 22 26 50 0Z";

/** The flame centred on (cx, cy). At scale 1 it is 100 x 170 pixels. */
export const flamePath = (cx: number, cy: number, scale: number) => {
  const p = (x: number, y: number) =>
    `${(cx + (x - 50) * scale).toFixed(1)} ${(cy + (y - 85) * scale).toFixed(1)}`;
  return `M${p(50, 0)}C${p(78, 26)} ${p(100, 56)} ${p(100, 85)}C${p(100, 114)} ${p(78, 144)} ${p(50, 170)}C${p(22, 144)} ${p(0, 114)} ${p(0, 85)}C${p(0, 56)} ${p(22, 26)} ${p(50, 0)}Z`;
};

/** A scale at which a flame centred anywhere in the box covers all of it. */
export const coverScale = (width: number, height: number) => (width / 50 + height / 85) * 1.6;
