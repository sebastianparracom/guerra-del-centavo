# Guerra del Centavo — Análisis de referencia y stack tecnológico

## 1. Análisis de la referencia: Danfo Run (danforun.com)

Lo que se ve al inspeccionar el sitio (diciembre de 2026):

| Aspecto | Hallazgo |
|---|---|
| Motor de render | **Three.js r186** sobre **WebGL2** (un solo `<canvas>`), sin motor de juego comercial |
| Build | **Vite** (bundles con hash, `modulepreload-polyfill`), código en **TypeScript** (`main.ts`) |
| Estilo gráfico | **2.5D**: mundo 3D de geometría simple generada por código, "vestida" con **sprites WebP** (fachadas, techos, señales, baches, charcos, basura, monedas). No carga modelos `.glb` |
| Escenario | Calle por tramos ("Area 1: Ojuelegba–Yaba"), paradas con nombres reales, texturas de asfalto sin costuras, techos de zinc, tanques de agua: identidad local muy marcada |
| Audio | Módulo `audio-*.js` y ningún archivo de audio: sonido **sintetizado con Web Audio API** + radio/música opcional |
| UI | HTML/CSS por encima del canvas (HUD, menús, garaje, misiones). Tipografías propias: Bangers, Lilita One, Inter |
| Móvil | Viewport bloqueado, layout compacto para pantallas táctiles, controles para zurdos, ajustes para la barra de Safari en iOS |
| Distribución | **PWA** (manifest, "Agregar a pantalla de inicio") + app Android |
| Backend | API propia: `/api/run`, `/leaderboard`, `/duel`, `/friends`, `/rewards`, `/config`; login con Google o correo; Google Analytics con consentimiento |
| Peso | ~6 MB transferidos en la primera carga (~2,3 MB de JS, ~3,3 MB de sprites) |

**Mecánica de la referencia** (solo como contexto): manejas un bus por carriles (←→), aceleras y frenas (↑↓), saltas barreras (Espacio), recoges pasajeros en una caja amarilla y los dejas en su parada para cobrar. También tiene misiones, garaje de personalización, ranking en vivo y duelos 1 vs 1.

## 2. Stack propuesto para Guerra del Centavo

Meta de peso: **menos de 1,5 MB en la primera carga** (4 veces menos que la referencia) y **60 fps en un Android de gama media**.

| Capa | Elección | Por qué |
|---|---|---|
| Lenguaje y build | **TypeScript + Vite** | Recarga instantánea al desarrollar y bundles pequeños con tree-shaking |
| Render | **Three.js (WebGL2)**, importando solo lo necesario | El mismo enfoque probado de la referencia; ~150 KB gzip. Permite 2.5D con cámara libre |
| Arte | Geometría low-poly generada por código + **sprites/atlas WebP** creados con **fal.ai** | Sin modelos pesados; cada fachada pesa 10–40 KB. Atlas para reducir draw calls |
| Colisiones | Lógica propia por carriles (AABB) | Un runner no necesita motor de física (ahorra 200 KB o más) |
| Audio | **Web Audio API** + [ZzFX](https://github.com/KilledByAPixel/ZzFX) (~1 KB) para efectos; música corta en **Opus** con carga diferida | Casi cero peso inicial |
| UI / menús | HTML + CSS sin framework (o **Preact**, 3 KB, si los menús crecen) | React sería exceso para HUD y menús |
| PWA | `vite-plugin-pwa` | Instalable, se juega offline, pantalla completa en el teléfono |
| Controles | Teclado + swipe/tap táctil + gamepad opcional | Escritorio y móvil desde el día 1 |
| Backend (fase 2) | **Supabase** (ranking, login, misiones diarias) | Ya tienes el conector; Postgres + auth sin servidor propio |
| Hosting | **Vercel** o Cloudflare Pages | CDN global gratis; ya tienes el conector de Vercel |
| Pipeline de assets | fal.ai → recorte de fondo → `sharp` (WebP + atlas) → `public/assets` | Assets consistentes, livianos y regenerables |

### Alternativa descartada (y cuándo reconsiderarla)
- **Phaser / PixiJS (2D puro):** aún más liviano (~100 KB), pero pierde la profundidad 2.5D que hace atractiva la referencia. Conviene si se elige un side-scroller 2D en la entrevista.
- **Unity / Godot WebGL:** builds de 10–40 MB y arranque lento en móvil. Incumple la restricción de ligereza.
