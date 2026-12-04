#!/usr/bin/env python3
"""Convierte las hojas generadas con fal.ai (art-src/raw/*.png) en sprites WebP livianos.

- Corta cada hoja en su cuadrícula.
- Quita el fondo magenta (#FF00FF) con borde suave y sin halo rosado.
- Recorta al contenido y lo centra, con el pie abajo, en un lienzo de proporción fija
  (así la proporción del sprite en el juego no cambia al reemplazar el arte de respaldo).
- Escribe public/assets/*.webp y public/assets/manifest.json.

Uso: python3 scripts/process-art.py
"""
import json
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'art-src', 'raw')
OUT = os.path.join(ROOT, 'public', 'assets')
os.makedirs(OUT, exist_ok=True)


def key_magenta(im: Image.Image) -> Image.Image:
    """Fondo magenta → transparente, con transición suave y "despill"."""
    im = im.convert('RGBA')
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            m = min(r, b) - g  # qué tan magenta es
            if m > 110:
                px[x, y] = (0, 0, 0, 0)
            elif m > 40:
                a = int(255 * (110 - m) / 70)
                # quita el tinte rosado del borde
                r2 = min(r, g + 40)
                b2 = min(b, g + 40)
                px[x, y] = (r2, g, b2, a)
    return im


def cells(im: Image.Image, cols: int, rows: int, inset: float = 0.0):
    w, h = im.size
    cw, ch = w / cols, h / rows
    for j in range(rows):
        for i in range(cols):
            l, t = i * cw + cw * inset, j * ch + ch * inset
            yield im.crop((int(l), int(t), int(l + cw - 2 * cw * inset), int(t + ch - 2 * ch * inset)))


def fit_sprite(cell: Image.Image, size: tuple[int, int], pad: float = 0.04) -> Image.Image:
    """Quita el fondo, recorta al contenido y lo pega centrado abajo en un lienzo fijo."""
    W, H = size
    # trabajar a 2x del tamaño final para que el keying sea rápido y con buen borde
    scale = min(W * 2.2 / cell.width, H * 2.2 / cell.height, 1)
    small = cell.resize((max(1, int(cell.width * scale)), max(1, int(cell.height * scale))), Image.LANCZOS)
    keyed = key_magenta(small)
    bbox = keyed.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()
    if bbox:
        keyed = keyed.crop(bbox)
    iw, ih = W * (1 - 2 * pad), H * (1 - pad)
    k = min(iw / keyed.width, ih / keyed.height)
    keyed = keyed.resize((max(1, int(keyed.width * k)), max(1, int(keyed.height * k))), Image.LANCZOS)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    canvas.paste(keyed, ((W - keyed.width) // 2, H - keyed.height), keyed)
    return canvas


def save(im: Image.Image, name: str, q: int = 80) -> str:
    path = os.path.join(OUT, name)
    im.save(path, 'WEBP', quality=q, method=6)
    return name


manifest: dict[str, list[str]] = {}

# Personajes: 4x2, lienzo 1:2
for sheet, key in [('pasajeros', 'pasajero'), ('peatones', 'peaton')]:
    im = Image.open(os.path.join(RAW, sheet + '.png'))
    manifest[key] = [save(fit_sprite(c, (128, 256)), f'{key}-{n}.webp') for n, c in enumerate(cells(im, 4, 2, 0.01))]

# Vehículos y varios: 2x2 (moto, ladrones, agente, pimpina)
im = Image.open(os.path.join(RAW, 'vehiculos.png'))
vc = list(cells(im, 2, 2, 0.01))
manifest['moto'] = [save(fit_sprite(vc[0], (160, 200)), 'moto.webp')]
manifest['ladrones'] = [save(fit_sprite(vc[1], (200, 240)), 'ladrones.webp')]
manifest['agente'] = [save(fit_sprite(vc[2], (128, 256)), 'agente.webp')]
manifest['pimpina'] = [save(fit_sprite(vc[3], (96, 128)), 'pimpina.webp')]

# Fachadas: 2x2 por barrio, sin transparencia, 320 px
for barrio in ['rola', 'cali', 'paisa', 'costa']:
    im = Image.open(os.path.join(RAW, f'fachadas-{barrio}.png')).convert('RGB')
    files = []
    for n, c in enumerate(cells(im, 2, 2, 0.012)):
        files.append(save(c.resize((320, 320), Image.LANCZOS), f'fachada-{barrio}-{n}.webp', 72))
    manifest['fachada-' + barrio] = files

# Logo
logo = Image.open(os.path.join(RAW, 'logo.png'))
logo = logo.resize((720, int(720 * logo.height / logo.width)), Image.LANCZOS)
logo = key_magenta(logo)
bbox = logo.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()
save(logo.crop(bbox) if bbox else logo, 'logo.webp', 82)

with open(os.path.join(OUT, 'manifest.json'), 'w') as f:
    json.dump(manifest, f, indent=1)

total = sum(os.path.getsize(os.path.join(OUT, x)) for x in os.listdir(OUT))
print(f'{len(os.listdir(OUT))} archivos, {total / 1024:.0f} KB en public/assets')
