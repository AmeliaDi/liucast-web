// Interaccion del navegador para la pagina LiuCast.
// La logica geometrica vive en layout.js para poder probarla con bun test.

import {
  MIN_H,
  MIN_W,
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
} from "./layout.js";

const STORAGE_KEY = "liucast.widget-bench.v1";

export const PLATFORMS = Object.freeze({
  linux: {
    title: "LINUX // TARGET_INFO",
    glyph: ">_",
    tagline: "CASA MATRIZ. EL NÚCLEO LATE AQUÍ.",
    x64: { label: "RUNTIME + TESTS", kind: "live" },
    arm: { label: "BUILD VERIFICADO", kind: "build" },
    note: "Linux x64 ejecuta tests, VA-API H.264, portal/PipeWire, ALSA, TLS 1.3 y llavero. Linux ARM64 pasa check y Clippy; la ejecución nativa sigue pendiente.",
  },
  windows: {
    title: "WINDOWS // TARGET_INFO",
    glyph: "[#]",
    tagline: "COMPILA EN x64 Y ARM64. DLL NATIVA EN CAMINO.",
    x64: { label: "CHECK + CLIPPY", kind: "build" },
    arm: { label: "CHECK + CLIPPY", kind: "build" },
    note: "Windows x64 y ARM64 pasan check y Clippy con el cargador de Blood. Sin ejecución nativa, sin captura DXGI/WGC ni raíces TLS del sistema: los módulos fallan cerrado.",
  },
  macos: {
    title: "MACOS // TARGET_INFO",
    glyph: "@",
    tagline: "RUTA ABIERTA. SOPORTE AÚN NO VERIFICADO.",
    x64: { label: "SIN CARRIL", kind: "pending" },
    arm: { label: "SIN CARRIL", kind: "pending" },
    note: "El HAL contempla nombres de plataforma, pero macOS no está en la matriz de verificación ni tiene captura, encoder o llavero implementados. No se anuncia como soportado.",
  },
});

function loadSaved() {
  try {
    if (typeof localStorage === "undefined") {
      return null;
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== SCHEMA_VERSION) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveState(state) {
  try {
    if (typeof localStorage === "undefined") {
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, ...state }));
  } catch {
    // Almacenamiento bloqueado o lleno: el banco sigue funcionando en memoria.
  }
}

function initNoiseToggle() {
  const button = document.getElementById("noise-toggle");
  if (!button) {
    return;
  }
  const apply = (on) => {
    document.body.classList.toggle("noise-on", on);
    button.setAttribute("aria-pressed", String(on));
    button.textContent = `TRAMA/RUIDO: ${on ? "ON" : "OFF"}`;
  };
  apply(document.body.classList.contains("noise-on"));
  button.addEventListener("click", () => {
    apply(!document.body.classList.contains("noise-on"));
  });
}

function initMenu() {
  const toggle = document.getElementById("menu-toggle");
  const nav = document.getElementById("main-nav");
  if (!toggle || !nav) {
    return;
  }
  const close = () => {
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
  };
  toggle.addEventListener("click", () => {
    const open = !nav.classList.contains("is-open");
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  });
  nav.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) {
      close();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      close();
    }
  });
}

function initPlatforms() {
  const tabs = Array.from(document.querySelectorAll("[data-platform]"));
  if (!tabs.length) {
    return;
  }
  const panel = document.getElementById("platform-panel");
  const title = document.getElementById("platform-title");
  const glyph = document.getElementById("platform-glyph");
  const tagline = document.getElementById("platform-tagline");
  const note = document.getElementById("platform-note");
  const x64 = document.getElementById("x64-state");
  const arm = document.getElementById("arm-state");

  const select = (key) => {
    const info = PLATFORMS[key];
    if (!info) {
      return;
    }
    for (const tab of tabs) {
      const active = tab.dataset.platform === key;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    }
    if (panel) {
      panel.setAttribute("aria-labelledby", `tab-${key}`);
    }
    if (title) title.textContent = info.title;
    if (glyph) glyph.textContent = info.glyph;
    if (tagline) tagline.textContent = info.tagline;
    if (note) note.textContent = info.note;
    if (x64) {
      x64.textContent = info.x64.label;
      x64.className = `arch-state arch-state--${info.x64.kind}`;
    }
    if (arm) {
      arm.textContent = info.arm.label;
      arm.className = `arch-state arch-state--${info.arm.kind}`;
    }
  };

  for (const tab of tabs) {
    tab.addEventListener("click", () => select(tab.dataset.platform));
  }
  select(tabs.find((tab) => tab.classList.contains("is-active"))?.dataset.platform ?? "linux");
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Cae al metodo clasico.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function initCopyCommands() {
  const button = document.getElementById("copy-commands");
  const pre = document.getElementById("quickstart-commands");
  if (!button || !pre) {
    return;
  }
  const original = button.textContent;
  let timer = 0;
  button.addEventListener("click", async () => {
    const lines = pre.textContent
      .split("\n")
      .filter((line) => line.trim().startsWith("$ "))
      .map((line) => line.replace(/^\s*\$\s?/, ""));
    const ok = await copyText(lines.join("\n"));
    button.textContent = ok ? "COPIADO" : "SELECCIONA Y COPIA";
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      button.textContent = original;
    }, 1600);
  });
}

function initWidgetBench() {
  const stage = document.getElementById("widget-stage");
  if (!stage) {
    return;
  }
  const status = document.getElementById("layout-status");
  const snapButton = document.getElementById("snap-toggle");
  const resetButton = document.getElementById("reset-layout");
  const aspectButtons = Array.from(document.querySelectorAll("button[data-aspect]"));
  const sceneButtons = Array.from(document.querySelectorAll("button[data-scene]"));
  const stageWrap = stage.closest(".stage-wrap");
  const nodes = new Map();
  for (const id of WIDGET_IDS) {
    const node = stage.querySelector(`[data-widget="${id}"]`);
    if (node) {
      nodes.set(id, node);
    }
  }

  const saved = loadSaved();
  const state = {
    scene: "principal",
    aspect: "landscape",
    snap: true,
    layouts: {},
  };

  const remember = (scene, aspect, layout) => {
    state.layouts[layoutKey(scene, aspect)] = sanitizeLayout(layout);
  };

  const readLayout = (scene, aspect) =>
    state.layouts[layoutKey(scene, aspect)] ?? defaultLayout(scene, aspect);

  const persist = () => {
    saveState({
      scene: state.scene,
      aspect: state.aspect,
      snap: state.snap,
      layouts: state.layouts,
    });
  };

  if (saved) {
    if (saved.scene === "principal" || saved.scene === "pausa" || saved.scene === "charla") {
      state.scene = saved.scene;
    }
    if (saved.aspect === "landscape" || saved.aspect === "portrait") {
      state.aspect = saved.aspect;
    }
    if (typeof saved.snap === "boolean") {
      state.snap = saved.snap;
    }
    if (saved.layouts && typeof saved.layouts === "object") {
      for (const [key, layout] of Object.entries(saved.layouts)) {
        if (layout && typeof layout === "object") {
          const [scene, aspect] = key.split(":");
          if (scene && aspect) {
            state.layouts[key] = sanitizeLayout(layout, defaultLayout(scene, aspect));
          }
        }
      }
    }
  }

  const guides = {
    x: document.createElement("div"),
    y: document.createElement("div"),
  };
  guides.x.className = "snap-guide snap-guide--x";
  guides.y.className = "snap-guide snap-guide--y";
  stage.append(guides.x, guides.y);

  const showGuides = (x, y) => {
    if (x == null) {
      guides.x.classList.remove("is-visible");
    } else {
      guides.x.style.left = `${x}%`;
      guides.x.classList.add("is-visible");
    }
    if (y == null) {
      guides.y.classList.remove("is-visible");
    } else {
      guides.y.style.top = `${y}%`;
      guides.y.classList.add("is-visible");
    }
  };

  const render = (activeId = null) => {
    const layout = readLayout(state.scene, state.aspect);
    for (const [id, node] of nodes) {
      const r = layout[id];
      node.style.left = `${r.x}%`;
      node.style.top = `${r.y}%`;
      node.style.width = `${r.w}%`;
      node.style.height = `${r.h}%`;
      node.classList.toggle("is-selected", id === activeId);
    }
    if (status) {
      if (activeId && layout[activeId]) {
        const r = layout[activeId];
        status.textContent = `${activeId.toUpperCase()} X:${formatPercent(r.x)} Y:${formatPercent(r.y)} W:${formatPercent(r.w)} H:${formatPercent(r.h)} // IMAN:${state.snap ? "ON" : "OFF"}`;
      } else {
        status.textContent = `ESCENA:${state.scene.toUpperCase()} ${state.aspect === "portrait" ? "9:16" : "16:9"} // IMAN:${state.snap ? "ON" : "OFF"}`;
      }
    }
  };

  const syncButtons = () => {
    for (const button of aspectButtons) {
      const active = button.dataset.aspect === state.aspect;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    for (const button of sceneButtons) {
      const active = button.dataset.scene === state.scene;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    if (snapButton) {
      snapButton.setAttribute("aria-pressed", String(state.snap));
      snapButton.textContent = `IMAN: ${state.snap ? "ON" : "OFF"}`;
    }
    stage.dataset.aspect = state.aspect;
    if (stageWrap) {
      stageWrap.classList.toggle("is-portrait", state.aspect === "portrait");
    }
  };

  const targetsFor = (id) => {
    const layout = readLayout(state.scene, state.aspect);
    return WIDGET_IDS.filter((other) => other !== id).map((other) => layout[other]);
  };

  const commit = (id, rect, activeId = id, save = true) => {
    const layout = readLayout(state.scene, state.aspect);
    layout[id] = clampRect(rect);
    remember(state.scene, state.aspect, layout);
    if (save) {
      persist();
    }
    render(activeId);
  };

  const pointerState = {
    id: null,
    mode: null,
    lastActive: null,
    startX: 0,
    startY: 0,
    startRect: null,
    stageW: 1,
    stageH: 1,
    pointerId: null,
  };

  const onPointerMove = (event) => {
    if (!pointerState.id || event.pointerId !== pointerState.pointerId) {
      return;
    }
    const dx = ((event.clientX - pointerState.startX) / pointerState.stageW) * 100;
    const dy = ((event.clientY - pointerState.startY) / pointerState.stageH) * 100;
    const start = pointerState.startRect;
    if (pointerState.mode === "drag") {
      const moved = moveRect(start, dx, dy);
      const snapped = snapRect(moved, {
        snap: state.snap,
        targets: targetsFor(pointerState.id),
      });
      showGuides(snapped.guides.x, snapped.guides.y);
      commit(pointerState.id, snapped.rect, pointerState.id, false);
    } else {
      const resized = clampRect({
        x: start.x,
        y: start.y,
        w: Math.max(MIN_W, start.w + dx),
        h: Math.max(MIN_H, start.h + dy),
      });
      const snapped = snapResize(resized, {
        snap: state.snap,
        targets: targetsFor(pointerState.id),
      });
      showGuides(snapped.guides.x, snapped.guides.y);
      commit(pointerState.id, snapped.rect, pointerState.id, false);
    }
  };

  const endPointer = (event) => {
    if (event.pointerId !== pointerState.pointerId) {
      return;
    }
    const activeId = pointerState.id;
    const node = activeId ? nodes.get(activeId) : null;
    const pointerId = pointerState.pointerId;
    pointerState.id = null;
    pointerState.mode = null;
    pointerState.pointerId = null;
    if (node) {
      node.classList.remove("is-dragging");
      try {
        node.releasePointerCapture(pointerId);
      } catch {
        // Ya no tenía captura o el navegador no la soporta.
      }
    }
    persist();
    showGuides(null, null);
    render(pointerState.lastActive ?? null);
  };

  for (const [id, node] of nodes) {
    node.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 && event.pointerType === "mouse") {
        return;
      }
      const handle = event.target instanceof Element ? event.target.closest(".resize-handle") : null;
      const bounds = stage.getBoundingClientRect();
      pointerState.id = id;
      pointerState.mode = handle ? "resize" : "drag";
      pointerState.lastActive = id;
      pointerState.startX = event.clientX;
      pointerState.startY = event.clientY;
      pointerState.startRect = { ...readLayout(state.scene, state.aspect)[id] };
      pointerState.stageW = bounds.width || 1;
      pointerState.stageH = bounds.height || 1;
      pointerState.pointerId = event.pointerId;
      node.classList.add("is-dragging");
      node.focus({ preventScroll: true });
      try {
        node.setPointerCapture(event.pointerId);
      } catch {
        // Algunos navegadores antiguos no soportan captura.
      }
      event.preventDefault();
      showGuides(null, null);
      render(id);
    });

    node.addEventListener("pointermove", onPointerMove);
    node.addEventListener("pointerup", endPointer);
    node.addEventListener("pointercancel", endPointer);
    node.addEventListener("lostpointercapture", (event) => {
      if (pointerState.id === id) {
        endPointer(event);
      }
    });

    node.addEventListener("focus", () => render(id));

    node.addEventListener("keydown", (event) => {
      const arrows = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      const delta = arrows[event.key];
      if (!delta) {
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          commit(id, defaultLayout(state.scene, state.aspect)[id], id);
        }
        return;
      }
      event.preventDefault();
      const step = event.shiftKey ? 1 : 5;
      const layout = readLayout(state.scene, state.aspect);
      const current = layout[id];
      const moved = moveRect(current, delta[0] * step, delta[1] * step);
      const snapped = snapRect(moved, {
        snap: state.snap,
        targets: targetsFor(id),
      });
      commit(id, snapped.rect, id);
    });
  }

  for (const button of aspectButtons) {
    button.addEventListener("click", () => {
      const aspect = button.dataset.aspect;
      if (aspect !== "landscape" && aspect !== "portrait") {
        return;
      }
      state.aspect = aspect;
      syncButtons();
      render();
      persist();
      showGuides(null, null);
    });
  }

  for (const button of sceneButtons) {
    button.addEventListener("click", () => {
      const scene = button.dataset.scene;
      if (!scene) {
        return;
      }
      state.scene = scene;
      syncButtons();
      render();
      persist();
      showGuides(null, null);
    });
  }

  if (snapButton) {
    snapButton.addEventListener("click", () => {
      state.snap = !state.snap;
      syncButtons();
      render();
      persist();
    });
  }

  if (resetButton) {
    resetButton.addEventListener("click", () => {
      const layout = defaultLayout(state.scene, state.aspect);
      remember(state.scene, state.aspect, layout);
      render();
      persist();
      showGuides(null, null);
    });
  }

  syncButtons();
  render();
}

export function boot() {
  initNoiseToggle();
  initMenu();
  initPlatforms();
  initCopyCommands();
  initWidgetBench();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
}
