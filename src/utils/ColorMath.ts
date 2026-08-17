export type ColorKey =
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "blue"
  | "indigo"
  | "violet"
  | "white"
  | "gray";

export interface ColorDef {
  hex: number;
  label: string;
  /** Note jouée à l'absorption (Hz) — les couleurs forment une gamme pentatonique. */
  note: number;
}

export const COLORS: Record<ColorKey, ColorDef> = {
  red: { hex: 0xff2d55, label: "Écarlate", note: 261.63 },
  orange: { hex: 0xff9c1a, label: "Ambre", note: 293.66 },
  yellow: { hex: 0xffe536, label: "Aurore", note: 329.63 },
  green: { hex: 0x3ef58a, label: "Émeraude", note: 392.0 },
  blue: { hex: 0x2fa8ff, label: "Saphir", note: 440.0 },
  indigo: { hex: 0x6b5cff, label: "Indigo", note: 523.25 },
  violet: { hex: 0xc45cff, label: "Violet", note: 587.33 },
  white: { hex: 0xfdfbff, label: "Lumière", note: 659.25 },
  gray: { hex: 0x8a8894, label: "Gris", note: 110.0 },
};

export const PRIMARIES: ColorKey[] = ["red", "yellow", "blue"];

export type MixEffect =
  | "teleport"
  | "blast"
  | "growth"
  | "invincible"
  | "vanish"
  | "none";

interface MixRule {
  inputs: ColorKey[];
  result: ColorKey;
  effect: MixEffect;
  description: string;
}

/** Théorie chromatique : les mélanges légaux du monde d'Iris. */
export const MIX_RULES: MixRule[] = [
  {
    inputs: ["red", "blue"],
    result: "violet",
    effect: "teleport",
    description: "Violet — faille courte, Iris se replie dans la lumière",
  },
  {
    inputs: ["red", "yellow"],
    result: "orange",
    effect: "blast",
    description: "Orange — souffle de chaleur, repousse le Gris",
  },
  {
    inputs: ["blue", "yellow"],
    result: "green",
    effect: "growth",
    description: "Émeraude — croissance végétale explosive",
  },
  {
    inputs: ["red", "yellow", "blue"],
    result: "white",
    effect: "invincible",
    description: "Blanc — flash d'invincibilité",
  },
];

export const EFFECT_OF: Partial<Record<ColorKey, MixEffect>> = {
  violet: "teleport",
  orange: "blast",
  green: "growth",
  white: "invincible",
  gray: "vanish",
};

function sortedKey(keys: ColorKey[]): string {
  return [...keys].sort().join("+");
}

export function findMix(keys: ColorKey[]): MixRule | null {
  const key = sortedKey(keys);
  return MIX_RULES.find((rule) => sortedKey(rule.inputs) === key) ?? null;
}

export function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
}

export function rgbToHex(r: number, g: number, b: number): number {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (clamp(r) << 16) | (clamp(g) << 8) | clamp(b);
}

/** Interpolation linéaire entre deux couleurs. */
export function lerpColor(a: number, b: number, t: number): number {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

/** Désature une couleur vers son luminance (t = 1 → gris pur). */
export function desaturate(hex: number, t: number): number {
  const [r, g, b] = hexToRgb(hex);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return rgbToHex(r + (lum - r) * t, g + (lum - g) * t, b + (lum - b) * t);
}

/** Éclaircit (t > 0) ou assombrit (t < 0) une couleur. */
export function shade(hex: number, t: number): number {
  return t >= 0 ? lerpColor(hex, 0xffffff, t) : lerpColor(hex, 0x000000, -t);
}

/** Moyenne additive de plusieurs couleurs — utilisée pour l'aura d'Iris. */
export function blendColors(hexes: number[]): number {
  if (hexes.length === 0) return COLORS.gray.hex;
  let r = 0;
  let g = 0;
  let b = 0;
  for (const hex of hexes) {
    const [hr, hg, hb] = hexToRgb(hex);
    r += hr;
    g += hg;
    b += hb;
  }
  return rgbToHex(r / hexes.length, g / hexes.length, b / hexes.length);
}

export function cssColor(hex: number): string {
  return `#${hex.toString(16).padStart(6, "0")}`;
}
