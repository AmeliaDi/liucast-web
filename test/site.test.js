import { describe, expect, test } from "bun:test";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const css = readFileSync(join(ROOT, "styles.css"), "utf8");
const app = readFileSync(join(ROOT, "app.js"), "utf8");

describe("integridad del sitio", () => {
  test("los IDs del documento son unicos y estan los interactivos requeridos", () => {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
    for (const required of [
      "noise-toggle",
      "menu-toggle",
      "main-nav",
      "widget-stage",
      "snap-toggle",
      "reset-layout",
      "platform-panel",
      "copy-commands",
    ]) {
      expect(unique.has(required)).toBe(true);
    }
  });

  test("todos los recursos locales referenciados existen", () => {
    const refs = [
      ...html.matchAll(/(?:href|src)="\.\/([^"]+)"/g),
      ...css.matchAll(/url\("\.\/([^"]+)"\)/g),
      ...app.matchAll(/from\s+"\.\/([^"]+)"/g),
    ].map((match) => match[1]);
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(existsSync(join(ROOT, ref)), ref).toBe(true);
    }
  });

  test("no se dependen fuentes ni estilos remotos", () => {
    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("fonts.gstatic.com");
    expect(html).not.toContain("<link rel=\"preconnect\"");
    expect(css).not.toMatch(/@import/);
  });

  test("reglas esteticas: sin radios, blur, vidrio ni degradados", () => {
    expect(css).not.toMatch(/border-radius\s*:(?!\s*0(?:[;\s}]|$))/);
    expect(css).not.toContain("backdrop-filter");
    expect(css).not.toContain("filter: blur");
    expect(css).not.toContain("linear-gradient");
    expect(css).not.toContain("radial-gradient");
    expect(css).not.toContain("conic-gradient");
    expect(css).not.toContain("rounded");
  });

  test("el interruptor de tramado/ruido esta visible y cableado", () => {
    expect(html).toContain('id="noise-toggle"');
    expect(html).toContain("TRAMA/RUIDO: ON");
    expect(html).toContain('class="noise-layer"');
    expect(app).toContain('getElementById("noise-toggle")');
    expect(app).toContain('classList.toggle("noise-on"');
    expect(css).toContain("body.noise-on");
  });

  test("la pagina usa tipografias pixel locales", () => {
    expect(css).toContain('src: url("./fonts/press-start-2p.woff2")');
    expect(css).toContain('src: url("./fonts/vt323.woff2")');
    expect(existsSync(join(ROOT, "fonts/OFL-PressStart2P.txt"))).toBe(true);
    expect(existsSync(join(ROOT, "fonts/OFL-VT323.txt"))).toBe(true);
  });
});

describe("modelo de plataformas", () => {
  test("expone Linux, Windows y macOS con estados verificados", async () => {
    const { PLATFORMS } = await import("../app.js");
    expect(Object.keys(PLATFORMS).sort()).toEqual(["linux", "macos", "windows"]);
    expect(PLATFORMS.linux.x64.kind).toBe("live");
    expect(PLATFORMS.linux.arm.kind).toBe("build");
    expect(PLATFORMS.windows.x64.kind).toBe("build");
    expect(PLATFORMS.macos.x64.kind).toBe("pending");
  });
});
