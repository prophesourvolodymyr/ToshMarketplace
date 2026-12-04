export const RAIL_WIDTH_DEFAULT = 240;
export const RAIL_WIDTH_MIN = 200;
export const RAIL_WIDTH_MAX = 380;
export const RAIL_SNAP_WIDTH = 150;
export const RAIL_KEY_STEP = 16;
export const RAIL_STORAGE_KEY = "tosh.marketplace.rail";

export interface RailLayout {
  collapsed: boolean;
  width: number;
}

export interface RailStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const DEFAULT_RAIL_LAYOUT: RailLayout = { collapsed: false, width: RAIL_WIDTH_DEFAULT };

export function clampRailWidth(width: number): number {
  if (!Number.isFinite(width)) return RAIL_WIDTH_DEFAULT;
  return Math.min(RAIL_WIDTH_MAX, Math.max(RAIL_WIDTH_MIN, Math.round(width)));
}

export function dragRail(layout: RailLayout, rawWidth: number): RailLayout {
  if (rawWidth < RAIL_SNAP_WIDTH) return { collapsed: true, width: layout.width };
  return { collapsed: false, width: clampRailWidth(rawWidth) };
}

export function keyRail(layout: RailLayout, key: string): RailLayout | undefined {
  switch (key) {
  case "ArrowLeft":
    return { collapsed: false, width: clampRailWidth(layout.width - RAIL_KEY_STEP) };
  case "ArrowRight":
    return { collapsed: false, width: clampRailWidth(layout.width + RAIL_KEY_STEP) };
  case "Home":
    return { collapsed: false, width: RAIL_WIDTH_MIN };
  case "End":
    return { collapsed: false, width: RAIL_WIDTH_MAX };
  default:
    return undefined;
  }
}

export function parseRailLayout(raw: string | null | undefined): RailLayout {
  if (!raw) return DEFAULT_RAIL_LAYOUT;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return DEFAULT_RAIL_LAYOUT;
    const { collapsed, width } = value as { collapsed?: unknown; width?: unknown };
    return { collapsed: collapsed === true, width: typeof width === "number" ? clampRailWidth(width) : RAIL_WIDTH_DEFAULT };
  } catch {
    return DEFAULT_RAIL_LAYOUT;
  }
}

export function readRailLayout(storage: RailStorage | undefined): RailLayout {
  try {
    return parseRailLayout(storage?.getItem(RAIL_STORAGE_KEY));
  } catch {
    return DEFAULT_RAIL_LAYOUT;
  }
}

export function writeRailLayout(storage: RailStorage | undefined, layout: RailLayout): void {
  try {
    storage?.setItem(RAIL_STORAGE_KEY, JSON.stringify({ collapsed: layout.collapsed, width: clampRailWidth(layout.width) }));
  } catch {
    return;
  }
}
