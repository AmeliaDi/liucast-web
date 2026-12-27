# LiuCast — sitio web

Página promocional estática de LiuCast (1985–1998: biseles duros, mapa de bits,
tramado y ruido con interruptor visible). Se sirve con **Bun** sin dependencias
externas.

Este repositorio contiene **solo la web**. El software vive en
[`AmeliaDi/liucast`](https://github.com/AmeliaDi/liucast).

## Desarrollo local

```sh
bun run dev     # http://127.0.0.1:4173
bun test        # pruebas del motor de widgets e integridad del sitio
```

Archivos:

- `index.html`: estructura y contenido.
- `styles.css`: sistema visual, biseles, patrones de tramado y responsive.
- `layout.js`: motor puro de snap/drag/resize por escena y aspecto (probado con Bun).
- `app.js`: interacción (ruido ON/OFF, menú, plataformas, copia y banco de widgets).
- `serve.js`: servidor estático mínimo con Bun.
- `fonts/`: Press Start 2P y VT323 con licencias OFL.
- `test/`: pruebas `bun test`.
- `vercel.json`: cabeceras y configuración estática para Vercel.

## Despliegue en Vercel

Importa este repositorio en Vercel con:

- Framework Preset: **Other**
- Build Command: (vacío)
- Output Directory: `.`
- Install Command: (vacío)

## Reglas estéticas

- Sin bordes redondeados, sin vidrio, sin blur y sin degradados morados.
- El interruptor **TRAMA/RUIDO: ON/OFF** de la barra superior activa/desactiva
  el tramado del fondo y la capa de ruido.
