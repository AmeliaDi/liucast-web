// Servidor estatico minimo con Bun para el sitio de LiuCast.
// No usa dependencias externas; la misma carpeta web/ se publica en Vercel.

import { extname, join, normalize, sep } from "node:path";

const ROOT = import.meta.dir;
const PORT = Number(process.env.PORT ?? 4173);
const HOST = process.env.HOST ?? "127.0.0.1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function safePath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) {
    return null;
  }
  const withIndex = decoded.endsWith("/") ? `${decoded}index.html` : decoded;
  const full = normalize(join(ROOT, withIndex));
  if (full !== ROOT && !full.startsWith(`${ROOT}${sep}`)) {
    return null;
  }
  return full;
}

const server = Bun.serve({
  port: PORT,
  hostname: HOST,
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    }
    const url = new URL(request.url);
    const path = safePath(url.pathname);
    if (!path) {
      return new Response("Forbidden", { status: 403 });
    }
    const file = Bun.file(path);
    if (!(await file.exists())) {
      return new Response("Not Found", { status: 404 });
    }
    const headers = {
      "Content-Type": MIME[extname(path).toLowerCase()] ?? "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    };
    return new Response(request.method === "HEAD" ? null : file, { headers });
  },
});

console.log(`LiuCast web: http://${HOST}:${server.port}`);
