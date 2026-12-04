import { describe, expect, test } from "bun:test";

import {
  DEFAULT_RAIL_LAYOUT,
  RAIL_SNAP_WIDTH,
  RAIL_STORAGE_KEY,
  RAIL_WIDTH_DEFAULT,
  RAIL_WIDTH_MAX,
  RAIL_WIDTH_MIN,
  clampRailWidth,
  dragRail,
  keyRail,
  parseRailLayout,
  readRailLayout,
  writeRailLayout,
  type RailStorage,
} from "./rail-layout";

function memoryStorage(initial: Record<string, string> = {}): RailStorage & { values: Map<string, string> } {
  const values = new Map(Object.entries(initial));
  return { values, getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) };
}

describe("rail width rules", () => {
  test("default is 240 px and clamps to 200–380 px", () => {
    expect(RAIL_WIDTH_DEFAULT).toBe(240);
    expect([RAIL_WIDTH_MIN, RAIL_WIDTH_MAX, RAIL_SNAP_WIDTH]).toEqual([200, 380, 150]);
    expect(DEFAULT_RAIL_LAYOUT).toEqual({ collapsed: false, width: 240 });
    expect(clampRailWidth(100)).toBe(200);
    expect(clampRailWidth(200)).toBe(200);
    expect(clampRailWidth(311.6)).toBe(312);
    expect(clampRailWidth(380)).toBe(380);
    expect(clampRailWidth(900)).toBe(380);
    expect(clampRailWidth(Number.NaN)).toBe(240);
    expect(clampRailWidth(Number.POSITIVE_INFINITY)).toBe(240);
  });

  test("dragging clamps between 150 and the limits and snaps closed below 150 px without losing the width", () => {
    const open = { collapsed: false, width: 260 };
    expect(dragRail(open, 320)).toEqual({ collapsed: false, width: 320 });
    expect(dragRail(open, 420)).toEqual({ collapsed: false, width: 380 });
    expect(dragRail(open, 190)).toEqual({ collapsed: false, width: 200 });
    expect(dragRail(open, RAIL_SNAP_WIDTH)).toEqual({ collapsed: false, width: 200 });
    expect(dragRail(open, RAIL_SNAP_WIDTH - 1)).toEqual({ collapsed: true, width: 260 });
    expect(dragRail(open, 0)).toEqual({ collapsed: true, width: 260 });
    expect(dragRail({ collapsed: true, width: 260 }, 300)).toEqual({ collapsed: false, width: 300 });
  });

  test("arrow keys move 16 px, Home and End jump to the limits, other keys are ignored", () => {
    const layout = { collapsed: false, width: 240 };
    expect(keyRail(layout, "ArrowRight")).toEqual({ collapsed: false, width: 256 });
    expect(keyRail(layout, "ArrowLeft")).toEqual({ collapsed: false, width: 224 });
    expect(keyRail({ collapsed: false, width: 204 }, "ArrowLeft")).toEqual({ collapsed: false, width: 200 });
    expect(keyRail({ collapsed: false, width: 376 }, "ArrowRight")).toEqual({ collapsed: false, width: 380 });
    expect(keyRail(layout, "Home")).toEqual({ collapsed: false, width: 200 });
    expect(keyRail(layout, "End")).toEqual({ collapsed: false, width: 380 });
    expect(keyRail(layout, "Enter")).toBeUndefined();
    expect(keyRail(layout, "ArrowUp")).toBeUndefined();
  });
});

describe("rail persistence for the tab session", () => {
  test("round-trips collapsed state and width", () => {
    const storage = memoryStorage();
    expect(readRailLayout(storage)).toEqual(DEFAULT_RAIL_LAYOUT);
    writeRailLayout(storage, { collapsed: true, width: 300 });
    expect(JSON.parse(storage.values.get(RAIL_STORAGE_KEY) ?? "{}")).toEqual({ collapsed: true, width: 300 });
    expect(readRailLayout(storage)).toEqual({ collapsed: true, width: 300 });
    writeRailLayout(storage, { collapsed: false, width: 9999 });
    expect(readRailLayout(storage)).toEqual({ collapsed: false, width: 380 });
  });

  test("falls back to defaults for missing, malformed, or hostile stored values", () => {
    expect(parseRailLayout(undefined)).toEqual(DEFAULT_RAIL_LAYOUT);
    expect(parseRailLayout(null)).toEqual(DEFAULT_RAIL_LAYOUT);
    expect(parseRailLayout("not json")).toEqual(DEFAULT_RAIL_LAYOUT);
    expect(parseRailLayout("42")).toEqual(DEFAULT_RAIL_LAYOUT);
    expect(parseRailLayout("null")).toEqual(DEFAULT_RAIL_LAYOUT);
    expect(parseRailLayout('{"collapsed":"yes","width":"wide"}')).toEqual({ collapsed: false, width: 240 });
    expect(parseRailLayout('{"collapsed":true,"width":12}')).toEqual({ collapsed: true, width: 200 });
  });

  test("tolerates unavailable or throwing storage", () => {
    const throwing: RailStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readRailLayout(throwing)).toEqual(DEFAULT_RAIL_LAYOUT);
    expect(() => writeRailLayout(throwing, DEFAULT_RAIL_LAYOUT)).not.toThrow();
    expect(readRailLayout(undefined)).toEqual(DEFAULT_RAIL_LAYOUT);
    expect(() => writeRailLayout(undefined, DEFAULT_RAIL_LAYOUT)).not.toThrow();
  });
});
