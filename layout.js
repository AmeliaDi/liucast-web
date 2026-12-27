// Motor puro del banco de widgets LiuCast.
// Coordenadas en porcentaje (0..100) del lienzo para que el layout sea
// independiente del tamano en pixeles del escenario 16:9 o 9:16.

export const SCHEMA_VERSION = 1;
export const WIDGET_IDS = Object.freeze(["chat", "camera", "metrics", "text"]);
export const SAFE_INSET = 6;
export const GRID_STEP = 5;
export const SNAP_THRESHOLD = 1.5;
export const MIN_W = 10;
export const MIN_H = 10;

const SIZE = 100;

function rect(x, y, w, h) {
  return { x, y, w, h };
}

export const PRESETS = Object.freeze({
  "principal:landscape": {
    chat: rect(4, 9, 29, 39),
    camera: rect(66, 10, 29, 43),
    metrics: rect(65, 64, 30, 25),
    text: rect(7, 67, 46, 19),
  },
  "principal:portrait": {
    chat: rect(6, 6, 56, 20),
    camera: rect(38, 30, 56, 28),
    metrics: rect(6, 62, 38, 14),
    text: rect(6, 80, 88, 12),
  },
  "pausa:landscape": {
    camera: rect(28, 14, 44, 56),
    chat: rect(4, 8, 22, 44),
    metrics: rect(74, 60, 22, 26),
    text: rect(4, 66, 40, 20),
  },
  "pausa:portrait": {
    chat: rect(6, 4, 56, 15),
    camera: rect(22, 22, 56, 32),
    text: rect(6, 58, 88, 10),
    metrics: rect(6, 70, 38, 12),
  },
  "charla:landscape": {
    camera: rect(4, 8, 42, 48),
    chat: rect(54, 10, 46, 42),
    text: rect(8, 68, 52, 20),
    metrics: rect(66, 64, 28, 24),
  },
  "charla:portrait": {
    chat: rect(6, 4, 88, 24),
    camera: rect(6, 32, 88, 28),
    metrics: rect(6, 64, 42, 12),
    text: rect(6, 80, 88, 12),
  },
});

export function layoutKey(scene, aspect) {
  return `${scene}:${aspect}`;
}

export function cloneLayout(layout) {
  const out = {};
  for (const id of WIDGET_IDS) {
    const src = layout && layout[id];
    if (src && ["x", "y", "w", "h"].every((k) => Number.isFinite(src[k]))) {
      out[id] = clampRect(src);
    } else {
      out[id] = { ...PRESETS["principal:landscape"][id] };
    }
  }
  return out;
}

export function defaultLayout(scene, aspect) {
  const preset = PRESETS[layoutKey(scene, aspect)] ?? PRESETS["principal:landscape"];
  return cloneLayout(preset);
}

export function clampNumber(value, min, max, fallback = min) {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, n));
}

export function round2(value) {
  return Math.round(value * 100) / 100;
}

export function clampRect(input) {
  const w = clampNumber(input?.w, MIN_W, SIZE, MIN_W);
  const h = clampNumber(input?.h, MIN_H, SIZE, MIN_H);
  const x = clampNumber(input?.x, 0, SIZE - w, 0);
  const y = clampNumber(input?.y, 0, SIZE - h, 0);
  return { x: round2(x), y: round2(y), w: round2(w), h: round2(h) };
}

export function sanitizeLayout(raw, fallback = PRESETS["principal:landscape"]) {
  const out = {};
  for (const id of WIDGET_IDS) {
    const src = raw && typeof raw === "object" ? raw[id] : null;
    const base = fallback && fallback[id] ? fallback[id] : PRESETS["principal:landscape"][id];
    if (src && ["x", "y", "w", "h"].every((k) => Number.isFinite(src[k]))) {
      out[id] = clampRect(src);
    } else if (base && ["x", "y", "w", "h"].every((k) => Number.isFinite(base[k]))) {
      out[id] = clampRect(base);
    } else {
      out[id] = { ...PRESETS["principal:landscape"][id] };
    }
  }
  return out;
}

function uniqueSorted(lines) {
  const seen = new Set();
  const out = [];
  for (const line of lines) {
    if (Number.isFinite(line)) {
      const value = round2(line);
      if (!seen.has(value)) {
        seen.add(value);
        out.push(value);
      }
    }
  }
  return out;
}

// Devuelve guias por prioridad: primero lienzo, zona segura y widgets;
// despues la cuadricula. Asi una guia semantica gana aunque la cuadricula
// este marginalmente mas cerca.
function buildAxisLines(targets, axis) {
  const primary = [0, SIZE, SIZE / 2, SAFE_INSET, SIZE - SAFE_INSET];
  for (const target of targets || []) {
    const start = axis === "x" ? target?.x : target?.y;
    const extent = axis === "x" ? target?.w : target?.h;
    if (!Number.isFinite(start) || !Number.isFinite(extent)) {
      continue;
    }
    primary.push(start, start + extent / 2, start + extent);
  }
  const grid = [];
  for (let v = 0; v <= SIZE; v += GRID_STEP) {
    grid.push(v);
  }
  return {
    primary: uniqueSorted(primary),
    grid: uniqueSorted(grid),
  };
}

function nearestLine(anchors, lines, threshold) {
  let best = null;
  for (const line of lines) {
    for (const anchor of anchors) {
      const delta = line - anchor;
      if (Math.abs(delta) > threshold + 1e-9) {
        continue;
      }
      if (!best || Math.abs(delta) < Math.abs(best.delta) - 1e-9) {
        best = { delta, line };
      }
    }
  }
  return best;
}

function snapAxis(rect, axis, lines, threshold) {
  const pos = axis === "x" ? rect.x : rect.y;
  const size = axis === "x" ? rect.w : rect.h;
  const anchors = [pos, pos + size / 2, pos + size];
  return (
    nearestLine(anchors, lines.primary, threshold) ??
    nearestLine(anchors, lines.grid, threshold)
  );
}

function snapEdge(edge, lines, threshold) {
  const anchors = [edge];
  return (
    nearestLine(anchors, lines.primary, threshold) ??
    nearestLine(anchors, lines.grid, threshold)
  );
}

export function snapRect(input, options = {}) {
  const snap = options.snap !== false;
  const threshold = Number.isFinite(options.threshold) ? options.threshold : SNAP_THRESHOLD;
  const targets = Array.isArray(options.targets) ? options.targets : [];
  let result = clampRect(input);
  if (!snap) {
    return { rect: result, guides: { x: null, y: null } };
  }
  const xSnap = snapAxis(result, "x", buildAxisLines(targets, "x"), threshold);
  if (xSnap) {
    result = { ...result, x: result.x + xSnap.delta };
  }
  const ySnap = snapAxis(result, "y", buildAxisLines(targets, "y"), threshold);
  if (ySnap) {
    result = { ...result, y: result.y + ySnap.delta };
  }
  return {
    rect: clampRect(result),
    guides: {
      x: xSnap ? xSnap.line : null,
      y: ySnap ? ySnap.line : null,
    },
  };
}

export function snapResize(input, options = {}) {
  const snap = options.snap !== false;
  const threshold = Number.isFinite(options.threshold) ? options.threshold : SNAP_THRESHOLD;
  const targets = Array.isArray(options.targets) ? options.targets : [];
  const base = clampRect(input);
  if (!snap) {
    return { rect: base, guides: { x: null, y: null } };
  }
  const linesX = buildAxisLines(targets, "x");
  const linesY = buildAxisLines(targets, "y");
  const right = base.x + base.w;
  const bottom = base.y + base.h;

  const bestRight = snapEdge(right, linesX, threshold);
  const bestBottom = snapEdge(bottom, linesY, threshold);

  const w = round2(clampNumber(base.w + (bestRight ? bestRight.delta : 0), MIN_W, SIZE - base.x));
  const h = round2(clampNumber(base.h + (bestBottom ? bestBottom.delta : 0), MIN_H, SIZE - base.y));
  const guideX =
    bestRight && Math.abs(base.x + w - bestRight.line) <= 0.02 ? bestRight.line : null;
  const guideY =
    bestBottom && Math.abs(base.y + h - bestBottom.line) <= 0.02 ? bestBottom.line : null;

  return {
    rect: { x: base.x, y: base.y, w, h },
    guides: { x: guideX, y: guideY },
  };
}

export function moveRect(input, dx, dy) {
  const base = clampRect(input);
  return clampRect({ ...base, x: base.x + dx, y: base.y + dy });
}

export function formatPercent(value) {
  return String(Math.round(clampNumber(value, 0, 100, 0))).padStart(2, "0");
}
