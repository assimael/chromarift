import type { ColorKey } from "../utils/ColorMath";

export type WorldObjectType =
  | "platform"
  | "wall"
  | "brittle"
  | "membrane"
  | "gate"
  | "source"
  | "creature"
  | "prism"
  | "lock"
  | "guardian"
  | "story"
  | "exit";

export interface WorldObjectDef {
  type: WorldObjectType;
  x: number;
  y: number;
  w?: number;
  h?: number;
  /** Couleur du décor / de la source / de la serrure. */
  color?: ColorKey;
  /** Couleur attendue par la projection. */
  accepts?: ColorKey;
  /** Effet déclenché quand la bonne couleur est projetée. */
  effect?: "rise" | "vine" | "liquefy" | "shatter";
  /** Distance de montée pour effect="rise". */
  rise?: number;
  /** Groupe serrures ↔ portail. */
  group?: string;
  /** Sens de déviation du prisme. */
  spin?: 1 | -1;
  /** Séquence chromatique à infliger au gardien. */
  sequence?: ColorKey[];
  /** Identifiant du fragment narratif. */
  id?: string;
  label?: string;
}

export interface DomainDef {
  id: string;
  name: string;
  subtitle: string;
  next?: string;
  width: number;
  height: number;
  spawn: { x: number; y: number };
  /** Couleurs du ciel, en hexadécimal CSS. */
  sky: [string, string];
  accent: string;
  /** Tonique de la nappe musicale (Hz) + couleur du domaine. */
  tonic: number;
  musicMode: "tribal" | "aerial" | "liquid";
  gray: { startX: number; speed: number; pressure: number };
  objects: WorldObjectDef[];
}
