# Guerra del Centavo

Infinite runner de busetas inspirado en las calles de Colombia. Maneje la buseta, recoja pasajeros donde le hagan la seña, cobre el pasaje, pare cuando timbren y defienda el producido del día de rivales, huecos, perros, retenes y atracadores.

Se juega en el navegador, en escritorio y en celular (vertical u horizontal), y se puede instalar como app (PWA).

**▶ Jugar ahora:** https://guerradelcentavo.com

Cada push a `main` se publica solo en GitHub Pages (`.github/workflows/deploy.yml`), con el dominio guerradelcentavo.com (DNS en Cloudflare).

## Jugar en local

```bash
npm install
npm run dev
```

Abra http://localhost:5173.

| Acción | Teclado | Táctil |
|---|---|---|
| Cambiar de carril | ← → / A D | Deslizar a los lados |
| Gas | ↑ / W | Botón GAS |
| Freno | ↓ / S | Botón FRENO |
| Pito | Espacio / H | Botón PITO |
| Pausa | P / Esc | ❚❚ |

## Scripts

- `npm run build`: chequea tipos y genera `dist/` (sitio estático listo para publicar).
- `npm run preview`: sirve `dist/` en local.
- `npm run size`: reporta el peso de la carga inicial y de lo que se carga bajo demanda.
- `python3 scripts/process-art.py`: recorta y convierte las hojas de arte de `art-src/raw/` en los sprites de `public/assets/` (las hojas originales no se versionan).

## Stack

TypeScript + Vite + Three.js. Efectos de sonido sintetizados con Web Audio; arte, voces y música generados con fal.ai. Todo lo ajustable del juego vive en [`src/config.ts`](src/config.ts).

## Documentación

- [Análisis de la referencia y stack](docs/01-analisis-y-stack.md)
- [Documento de diseño (GDD) del MVP](docs/02-gdd-mvp.md)
