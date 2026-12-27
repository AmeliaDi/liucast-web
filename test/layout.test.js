import { describe, expect, test } from "bun:test";

import {
  GRID_STEP,
  MIN_H,
  MIN_W,
  PRESETS,
  SAFE_INSET,
  SCHEMA_VERSION,
  WIDGET_IDS,
  clampRect,
  defaultLayout,
  formatPercent,
  layoutKey,
  moveRect,
  sanitizeLayout,
  snapRect,
  snapResize,
} from "../layout.js";

const SCENES = ["principal", "pausa", "charla"];
const ASPECTS = ["landscape", "portrait"];

describe("presets y saneado", () => {
  test("todas las combinaciones escena/aspecto tienen los cuatro widgets dentro del lienzo", () => {
    for (const scene of SCENES) {
      for (const aspect of ASPECTS) {
        const layout = defaultLayout(scene, aspect);
        for (const id of WIDGET_IDS) {
          const r = layout[id];
          expect(r.w).toBeGreaterThanOrEqual(MIN_W);
          expect(r.h).toBeGreaterThanOrEqual(MIN_H);
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(r.y).toBeGreaterThanOrEqual(0);
          expect(r.x + r.w).toBeLessThanOrEqual(100.0001);
          expect(r.y + r.h).toBeLessThanOrEqual(100.0001);
        }
      }
    }
  });

  test("layoutKey une escena y aspecto", () => {
    expect(layoutKey("principal", "portrait")).toBe("principal:portrait");
    expect(PRESETS[layoutKey("charla", "landscape")]).toBeDefined();
  });

  test("clampRect recorta al lienzo y respeta minimos", () => {
    expect(clampRect({ x: -20, y: 120, w: 500, h: 0 })).toEqual({
      x: 0,
      y: 90,
      w: 100,
      h: MIN_H,
    });
    expect(clampRect({ x: 80, y: 80, w: 40, h: 40 })).toEqual({
      x: 60,
      y: 60,
      w: 40,
      h: 40,
    });
    expect(clampRect({})).toEqual({ x: 0, y: 0, w: MIN_W, h: MIN_H });
  });

  test("sanitizeLayout repara valores invalidos y conserva los validos", () => {
    const fallback = defaultLayout("principal", "landscape");
    const raw = {
      chat: { x: 10, y: 20, w: 30, h: 40 },
      camera: { x: "no", y: 1, w: 2, h: 3 },
      metrics: null,
      text: { x: 200, y: -5, w: 0, h: 0 },
    };
    const clean = sanitizeLayout(raw, fallback);
    expect(clean.chat).toEqual({ x: 10, y: 20, w: 30, h: 40 });
    expect(clean.camera).toEqual(fallback.camera);
    expect(clean.metrics).toEqual(fallback.metrics);
    expect(clean.text.x).toBe(100 - clean.text.w);
    expect(clean.text.y).toBe(0);
    expect(clean.text.w).toBeGreaterThanOrEqual(MIN_W);
    expect(clean.text.h).toBeGreaterThanOrEqual(MIN_H);
  });

  test("el esquema publico es estable", () => {
    expect(SCHEMA_VERSION).toBe(1);
  });
});

describe("snap de movimiento", () => {
  test("engancha el borde izquierdo a la zona segura", () => {
    const rect = { x: SAFE_INSET + 0.8, y: 30, w: 20, h: 20 };
    const result = snapRect(rect, { snap: true, targets: [] });
    expect(result.rect.x).toBe(SAFE_INSET);
    expect(result.guides.x).toBe(SAFE_INSET);
  });

  test("engancha el centro al centro del lienzo", () => {
    const w = 20;
    const rect = { x: 50 - w / 2 + 0.7, y: 30, w, h: 20 };
    const result = snapRect(rect, { snap: true, targets: [] });
    expect(result.rect.x).toBe(40);
    expect(result.guides.x).toBe(50);
  });

  test("la guia semantica gana a la cuadricula", () => {
    // 15.8 esta a 0.8 de la zona segura (6 + 10 = 16 no; mejor: x=6.9)
    const rect = { x: SAFE_INSET + 0.9, y: 31, w: 11, h: 11 };
    const result = snapRect(rect, { snap: true, targets: [] });
    expect(result.rect.x).toBe(SAFE_INSET);
    expect(result.guides.x).toBe(SAFE_INSET);
  });

  test("engancha a la cuadricula cuando no hay otra guia cercana", () => {
    // x=35.6: ningun borde semantico a <=1.5 (0, 6, 50, 94, 100, 35? no)
    const rect = { x: GRID_STEP * 7 + 0.6, y: 41, w: 11, h: 11 };
    const result = snapRect(rect, { snap: true, targets: [] });
    expect(result.rect.x).toBeCloseTo(GRID_STEP * 7, 1);
  });

  test("engancha contra los bordes de otro widget", () => {
    const other = { x: 40, y: 10, w: 20, h: 20 };
    const rect = { x: 60.7, y: 33, w: 15, h: 15 };
    const result = snapRect(rect, { snap: true, targets: [other] });
    expect(result.rect.x).toBe(60);
    expect(result.guides.x).toBe(60);
  });

  test("con el iman apagado no mueve el rectangulo", () => {
    const rect = { x: 12.34, y: 23.45, w: 20, h: 20 };
    const result = snapRect(rect, { snap: false, targets: [] });
    expect(result.rect).toEqual(rect);
    expect(result.guides).toEqual({ x: null, y: null });
  });

  test("siempre devuelve el rectangulo dentro del lienzo", () => {
    const result = snapRect({ x: 95, y: 95, w: 30, h: 30 }, { snap: true, targets: [] });
    expect(result.rect.x + result.rect.w).toBeLessThanOrEqual(100);
    expect(result.rect.y + result.rect.h).toBeLessThanOrEqual(100);
  });

  test("moveRect traslada y recorta", () => {
    const moved = moveRect({ x: 90, y: 10, w: 20, h: 20 }, 20, -20);
    expect(moved).toEqual({ x: 80, y: 0, w: 20, h: 20 });
  });
});

describe("snap de redimensionado", () => {
  test("engancha el borde derecho a la zona segura", () => {
    const width = 100 - SAFE_INSET - 10 + 0.7;
    const rect = { x: 10, y: 10, w: width, h: 20 };
    const result = snapResize(rect, { snap: true, targets: [] });
    expect(result.rect.x + result.rect.w).toBe(100 - SAFE_INSET);
    expect(result.guides.x).toBe(100 - SAFE_INSET);
  });

  test("engancha el borde inferior al borde de otro widget", () => {
    const other = { x: 10, y: 50, w: 30, h: 20 };
    // Borde inferior 42.3: lejos de guias semanticas y de la cuadricula (40/45).
    const rect = { x: 60, y: 10, w: 20, h: 32.3 };
    const result = snapResize(rect, { snap: true, targets: [other] });
    expect(result.guides.y).toBeNull();
    expect(result.rect.h).toBe(32.3);

    // Borde inferior 49.4: a 0.6 del borde superior del otro widget (50).
    const close = { x: 60, y: 10, w: 20, h: 39.4 };
    const snapped = snapResize(close, { snap: true, targets: [other] });
    expect(snapped.rect.y + snapped.rect.h).toBe(50);
    expect(snapped.guides.y).toBe(50);
  });

  test("respeta minimos al reducir", () => {
    const result = snapResize({ x: 10, y: 10, w: 10, h: 10 }, { snap: false, targets: [] });
    expect(result.rect.w).toBeGreaterThanOrEqual(MIN_W);
    expect(result.rect.h).toBeGreaterThanOrEqual(MIN_H);
    const tiny = snapResize({ x: 10, y: 10, w: 2, h: 2 }, { snap: true, targets: [] });
    expect(tiny.rect.w).toBe(MIN_W);
    expect(tiny.rect.h).toBe(MIN_H);
  });

  test("no desborda el lienzo al agrandar", () => {
    const result = snapResize({ x: 70, y: 70, w: 40, h: 40 }, { snap: true, targets: [] });
    expect(result.rect.x + result.rect.w).toBeLessThanOrEqual(100);
    expect(result.rect.y + result.rect.h).toBeLessThanOrEqual(100);
  });
});

describe("formato", () => {
  test("formatPercent acota y rellena a dos digitos", () => {
    expect(formatPercent(4)).toBe("04");
    expect(formatPercent(100)).toBe("100");
    expect(formatPercent(-3)).toBe("00");
    expect(formatPercent(Number.NaN)).toBe("00");
  });
});
