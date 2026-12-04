# Guerra del Centavo — Documento de diseño (MVP v0.1)

> Infinite runner 2.5D para navegador (escritorio y móvil). Eres el conductor de una buseta en la "guerra del centavo": la pelea callejera entre busetas por cada pasajero. Recoge gente donde haga la seña, déjala en su esquina, cobra el pasaje y no te quedes sin latas ni sin gasolina.

Las cifras en `código` son parámetros iniciales para ajustar en las pruebas de juego.

---

## 1. Decisiones de la entrevista

| Tema | Decisión |
|---|---|
| Protagonista | Conductor de buseta |
| Escenario | Ciudad ficticia mixta: barrios de distintas regiones que se alternan |
| Visual | 2.5D, cámara alta detrás de la buseta, low-poly + sprites |
| Objetivo | Recoger y dejar pasajeros para cobrar (el puntaje es la plata) |
| Controles | 3 carriles + gas/freno |
| Derrota | Latas (3 golpes) + gasolina que se agota |
| Obstáculos | Busetas rivales, huecos y charcos, piedras, perros callejeros, carretas de fruta, sillas Rimax, motos y peatones, retenes de tránsito |
| Pasajeros | Paran donde sea (hacen la seña desde el andén) |
| Sobrecupo | Permitido, con riesgo |
| Tono | Caricatura con humor, apto para todo público |
| Progresión | Solo puntaje y récord local (sin economía persistente) |
| Orientación | Vertical y horizontal (layout adaptable) |
| Audio | Voz del ayudante, pitos y música tropical original corta |
| Idioma | Español colombiano (textos en un archivo aparte, listos para traducir) |
| Ranking | Solo local en el MVP; ranking en línea con Supabase en la fase 2 |

---

## 2. Bucle principal (30 segundos de juego)

```
Ver a alguien haciendo la seña en cualquier parte del andén
  → pasarte al carril derecho, ganarle a la buseta rival y frenar cerca
  → el pasajero se sube y PAGA DE UNA ($)
  → seguir esquivando huecos, motos, peatones y atracadores
  → ¡TIIIN! un pasajero timbra → indicador de PARADA en pantalla
  → orillarse y parar rápido; si no, insultos y la plata se va descontando
  → tanquear en la estación cuando el bus vaya vacío (si va lleno, se bajan bravos)
```

**Tensión central:** frenar te hace lento y vulnerable (las rivales te roban pasajeros), pero hay que frenar para subir gente (plata) y para bajarla (si no, castigo). Llevar el bus lleno da plata y genera timbres. Tanquear con gente adentro sale caro. Y los atracadores en moto pueden llevarse todo el producido en un segundo.

---

## 3. Mecánicas

### 3.1 Movimiento
- **3 carriles.** El carril derecho queda junto al andén: es donde se recoge y se deja gente.
- **Velocidad crucero automática y progresiva:** arranca en `42 km/h` y sube `6 km/h` cada `500 m` (un "nivel", con aviso en pantalla) hasta un techo de `105 km/h`. Con el gas se suman `+30 km/h`. La cámara abre el ángulo con la velocidad para que se sienta.
- **Gas:** acelera por encima del crucero (hasta `+30 km/h`). Gastas más gasolina y suben las probabilidades de multa.
- **Freno:** baja la velocidad hasta detenerte. Un frenazo brusco da un pequeño "¡Ay, mijo!" de los pasajeros (solo humor).
- **Pito:** hace que peatones y motos que estén delante se aparten (recarga de `3 s`). Es la herramienta de la "guerra".

| Acción | Teclado | Táctil |
|---|---|---|
| Cambiar de carril | ← → / A D | Swipe izquierda/derecha en cualquier parte |
| Gas | ↑ / W | Mantener botón **GAS** (derecha) |
| Freno | ↓ / S | Mantener botón **FRENO** (izquierda) |
| Pito | Espacio / H | Botón **PITO** (o doble tap) |
| Pausa | P / Esc | Botón ⏸ |

Hay opción de controles para zurdos (se invierten los botones).

### 3.2 Pasajeros: se suben donde sea y pagan al subir
- Aparecen en **cualquier parte** del andén derecho haciendo la seña, en grupos de `1–4` (más grupos de 2–3 que antes), separados `130–230 m` para que haya tramos largos de velocidad.
- **Para subirlos:** estar en el carril derecho a menos de `15 km/h` dentro de su zona (`±6 m`). Se sube uno cada `0,35 s`.
- **Cobro inmediato:** cada pasajero paga el pasaje (`$3.000` × multiplicador de racha) en cuanto se sube.
- Si pasas de largo o una **buseta rival** frena antes que tú, el pasajero se va con ella.

### 3.2b Timbre y parada (bajar pasajeros)
- Cada pasajero a bordo timbra al azar entre `26` y `65 s` después de subirse. Suena el **timbre** ("¡tiiin!") y aparece en pantalla el **indicador de PARADA** con un contador.
- **Para bajarlo:** orillarse (carril derecho) y parar (menos de `5 km/h`). Se bajan todos los que timbraron, uno cada `0,3 s`.
- **Aprovechan la parada:** al parar, los que iban a timbrar en los próximos `12 s` se bajan también ("¡Yo también me bajo aquí!"). Menos frenadas, más ritmo.
- **Margen de gracia:** `3 s`. Si paras a tiempo, la racha sube. Mientras estás bien parado y la gente se baja, no corre el descuento.
- **Castigo creciente:** pasado el margen, el pasajero empieza a insultar ("¡Me va a llevar donde su madre!", "¡Oiga, hace rato timbré!") y **se descuenta plata del producido** cada segundo. El descuento crece mientras el indicador siga encendido: `$150/s` al inicio, `+$100/s` por cada segundo extra y por cada pasajero esperando. El producido puede quedar en negativo.

### 3.3 Cupo y sobrecupo
- **Cupo:** `20` sentados. **Sobrecupo:** hasta `+10` de pie.
- Con sobrecupo: velocidad máxima `-10 %`, consumo de gasolina `+20 %` y la buseta se ve "cargada" (se inclina, gente por la ventana).
- Si pasas un **retén** con sobrecupo, te multan `$2.000` por cada pasajero de más.

### 3.4 Latas (vida)
- La buseta aguanta **3 golpes** y se va abollando visualmente (parachoques caído, vidrio roto, humo).
- **Golpe:** chocar con un vehículo, una moto o un obstáculo grande. Después del golpe hay `1,5 s` de invulnerabilidad parpadeando.
- **Peatones:** nunca hay atropellos (tono apto para todos). Saltan hacia atrás gritando y tú pierdes `$1.000` de "susto" más el multiplicador.
- **Taller (raro):** cada `~1.500 m` puede salir un "mecánico de esquina": frenas ahí y pagas `$8.000` para recuperar una lata.

### 3.5 Gasolina
- **Tanque:** `100`. Consumo base `1,2/s`, escalado por velocidad y sobrecupo.
- **Estación de servicio** cada `~900 m` en el andén derecho, anunciada con un letrero `150 m` antes. Si paras en la zona de la estación, tanqueas automáticamente (`25` unidades por segundo, `$100` por unidad). Solo tanqueas hasta donde te alcance la plata.
- **Tanquear con pasajeros:** todos los pasajeros se bajan bravos, insultan ("¡¿Se pone a tanquear con gente?!", "¡Llevo afán, señor!") y se van a pie. **No se pierde plata** (ya pagaron al subir): es solo el momento de los insultos.
- **Pimpinero** (raro, en la calle): +`25` de gasolina gratis si pasas por encima, guiño humorístico.
- **Sin gasolina:** la buseta se va apagando en `3 s` y se acaba la partida.

### 3.6 Obstáculos y amenazas

| Obstáculo | Comportamiento | Efecto |
|---|---|---|
| **Buseta rival** | Va más o menos a tu velocidad. Si viene detrás y estás parado, frena o te adelanta por otro carril (nunca te choca por detrás). Se te cierra al ver pasajeros, frena en seco en el andén y te roba la gente | Choque = −1 lata. Adelantarla cerca = bonus "¡Cerrón!" |
| **Hueco** | Fijo en un carril (plano, se ve poco) | Golpe seco: −velocidad y te quejan los pasajeros; a más de `80 km/h`, −1 lata |
| **Piedra** | Piedrón 3D fijo en un carril | −1 lata y lluvia de piedritas |
| **Carreta de fruta** | Carreta 3D con sombrilla de colores, fija | −1 lata, sale volando y explota en mangos. El vendedor reclama |
| **Silla Rimax + balde** | "Guardando el puesto" en un carril | No quita lata: sale volando, baja un poco la velocidad y el dueño se queja |
| **Perro callejero** | Echado en un carril (con "Zzz") o cruzando cuando llegas | El pito lo despierta y corre al andén. Si no, frenazo: el perro brinca ileso, multa por susto de `$800` y se pierde la racha |
| **Charco** | Fijo | Salpica a la gente del andén (humor) y la seña se cancela un momento |
| **Moto** | Zigzaguea entre carriles con aviso visual. Nunca te pega por detrás: frena o se abre | Choque = −1 lata. El pito la aparta |
| **Peatón cruzando** | Cruza por donde no es | Ver 3.4. El pito lo hace correr |
| **Retén de tránsito** | Aviso "¡Ojo, retén adelante!" a `150 m` | Multa por sobrecupo o por pasar a más de `50 km/h` |
| **Atracadores en moto** | Esporádicos, desde `~800 m`. Una moto con 2 hombres armados adelanta al bus y se atraviesa parada en un carril adelante durante `~6 s`. Aviso: "¡Ojo con esa moto!" | Si los golpeas, **no pierdes lata: es un ATRACO** y se roban todo el producido del día (parámetro `ATRACO_PORCENTAJE = 100 %`). Se esquivan cambiando de carril o frenando |

**Regla de choques:** solo cuenta lo que el bus golpea con el frente. Lo que llega por detrás o por el costado (otra buseta, una moto, un peatón o un perro contra un bus quieto) nunca es culpa del conductor.

### 3.7 Puntaje: "el producido del día"
- **Puntaje = plata neta** (pasajes + bonus − multas − gasolina − descuentos por timbre − atracos).
- **Racha:** cada parada atendida dentro del margen de gracia sube el multiplicador (`x1 → x5`). Un golpe o un atraco lo reinicia.
- **Bonus:** "¡Cerrón!" (adelantar a una rival a menos de `1 m`) `+$500`; robarle el pasajero a una rival `+$300`.
- **Pantalla final:** el "tiquete del día" con el producido, los kilómetros, los pasajeros, las multas y el récord. Botón **"Otra vuelta"**.
- **Récord:** se guarda en `localStorage`, junto con el mejor puntaje y la mayor distancia.

---

## 4. La ciudad: "Villa Centavo" (nombre provisional)

Calle infinita generada por **tramos** (`chunks` de `60 m`) que se ensamblan al vuelo. El barrio cambia cada `~600 m` con una transición (un puente, una glorieta o un letrero de barrio):

| Barrio | Inspiración | Paleta y elementos |
|---|---|---|
| **La Rola** | Bogotá | Ladrillo, nubes grises, llovizna, busetas verdes y blancas, tiendas con toldo |
| **El Morro Paisa** | Medellín | Fachadas de colores en ladera, balcones con flores, cable aéreo al fondo |
| **La Sucursal** | Cali | Sol intenso, palmeras, salsa en las tiendas, chivas de colores |
| **El Malecón** | Barranquilla / costa | Pastel, sombra de almendros, picó en la esquina, calor (el aire tiembla) |

Cada barrio reutiliza la misma geometría (calle, andenes, bloques de edificio) y cambia texturas, fachadas, paleta de luz y decoraciones. Así el peso extra por barrio queda en `~150–250 KB`.

### Curva de dificultad (por distancia)

| Distancia | Cambios |
|---|---|
| 0–400 m | Tutorial integrado: solo pasajeros y huecos, aparece la primera bomba |
| 400–1.200 m | Entran motos y la primera buseta rival |
| 1.200–2.500 m | Peatones, retenes, más rivales, sube el crucero |
| 2.500 m o más | Densidad máxima, rivales agresivas, combinaciones de obstáculos |

**Duración objetivo de una partida:** `2–4 minutos`.

---

## 5. Presentación

### Cámara y visual
- Cámara alta detrás de la buseta (`~35°` de inclinación), con un leve balanceo al frenar y temblor en los golpes.
- Arte de caricatura: colores saturados, contornos marcados en los sprites y la buseta exagerada (grande, cromada, con letreros pintados a mano: "Dios me guíe", "Ruta 13 Centro").
- Rendimiento: resolución dinámica (`devicePixelRatio` máximo `2`, bajando si caen los fps) y sombras falsas con sprites.

### HUD
- **Arriba:** producido ($), multiplicador, distancia.
- **Izquierda:** latas (3 íconos) y medidor de gasolina.
- **Derecha:** pasajeros a bordo `14/20`, con un indicador de sobrecupo en rojo.
- **Indicador de PARADA:** campana grande que parpadea con la cantidad de pasajeros que timbraron y un contador. Pasa de verde a rojo cuando empieza el descuento.
- **Vertical:** HUD compacto arriba y botones grandes abajo. **Horizontal:** HUD a los lados.

### Audio
- **Voz del ayudante:** `~12` clips cortos generados con TTS en español colombiano ("¡Suba que hay puesto!", "¡Corra pa'trás, mamita!", "¡Pare en la esquina!", "¡Retén, retén!"), en Opus de `~5–10 KB` cada uno.
- **Efectos sintetizados (ZzFX):** pito, frenazo, golpe, monedas, motor (cambia el tono con la velocidad).
- **Música:** 2–3 loops tropicales originales de `30–45 s` (cumbia, salsa, champeta), uno por barrio, en Opus de `~150 KB` y con carga diferida después del primer frame.

---

## 6. Alcance del MVP

**Incluido:** la buseta con sus controles, 3 carriles, pasajeros (subir y pagar, timbre y parada), sobrecupo, latas, gasolina con estaciones de servicio, atracadores en moto, rivales, huecos, charcos, piedras, perros, carretas, sillas, motos, peatones, retenes, 2 barrios (La Rola y La Sucursal), HUD, pantalla final, récord local, pausa, sonido, PWA instalable, y soporte de escritorio y móvil en ambas orientaciones.

**Fuera del MVP (backlog):** los otros 2 barrios, garaje y personalización, misiones diarias, ranking en línea (Supabase), duelos, emisoras de radio, logros, inglés y app Android.

---

## 7. Plan de construcción

1. **Andamio:** Vite + TypeScript + Three.js, bucle de juego con paso fijo, input unificado (teclado y táctil) y despliegue de prueba.
2. **Greybox jugable:** todo con cubos y colores planos. Calle infinita por chunks, carriles, gas/freno, pasajeros, gasolina, latas y puntaje. **Aquí se valida si es divertido.**
3. **Obstáculos e IA:** rivales, motos, peatones, retenes y la curva de dificultad.
4. **Arte con fal.ai:** buseta, rivales, fachadas por barrio, decals y personajes. Se procesan a WebP y se empaquetan en atlas.
5. **Audio:** voz del ayudante, efectos ZzFX y música.
6. **Pulido y móvil:** HUD responsive, rendimiento en Android de gama media, PWA y pantalla final.
7. **Publicación:** Vercel, con un presupuesto de peso verificado (menos de 1,5 MB en la carga inicial).
