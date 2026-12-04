// Textos del juego (español colombiano). Separados del código para poder traducir después.

export const T = {
  titulo: 'Guerra del Centavo',
  lema: 'Cada pasajero cuenta. Cada centavo también.',
  jugar: '¡Arranque!',
  otraVuelta: 'Otra vuelta',
  inicio: 'Inicio',
  continuar: 'Seguir',
  pausa: 'Pausa',
  record: 'Récord',
  producido: 'Producido',
  parada: 'PARADA',
  orillese: '¡Oríllese a la derecha!',
  yaNoCabe: '¡Ya no cabe nadie!',
  sinPlataGasolina: '¡Sin plata pa\' la gasolina!',
  tanqueando: 'Tanqueando…',
  reten: '¡Ojo, retén adelante!',
  estacion: 'Estación de servicio adelante',
  taller: 'Taller de esquina adelante',
  motoSospechosa: '¡Ojo con esa moto!',
  atraco: '¡ATRACO!',
  multa: 'MULTA',
  cerron: '¡Cerrón!',
  robo: '¡Le robó el pasajero!',
  teRobaron: 'La otra buseta se llevó al pasajero',
  susto: '¡Casi lo atropella!',
  finLatas: '¡Se varó la buseta!',
  finGasolina: '¡Se quedó sin gasolina!',
  bienvenido: 'Bienvenido a',
  tiquete: 'Tiquete del día',
  distancia: 'Distancia',
  pasajeros: 'Pasajeros',
  multas: 'Multas y descuentos',
  robado: 'Robado',
  nuevoRecord: '¡NUEVO RÉCORD!',
  tutorial: [
    'Frene en el carril derecho junto a la gente que hace la seña: pagan apenas se suben.',
    'Cuando timbren, oríllese y pare rápido o le van descontando plata.',
    'Tanquee con el bus vacío: si hay gente, se bajan bravos y piden devolución.',
  ],
  teclas: '← → carril · ↑ gas · ↓ freno · Espacio pito · P pausa · M sonido',
};

// Lo que gritan los pasajeros cuando timbraron y el conductor no para.
export const INSULTOS_PARADA = [
  '¡Me va a llevar donde su madre o qué!',
  '¡Oiga, hace rato timbré!',
  '¡Pare, pues, chofer!',
  '¡Ey, que me pasé!',
  '¡Este señor está sordo!',
  '¡Pare que yo me bajo aquí!',
  '¡Ole, la parada!',
  '¡Timbré hace tres cuadras!',
];

// Cuando el conductor se pone a tanquear con gente adentro.
export const INSULTOS_TANQUEO = [
  '¡¿Se pone a tanquear con gente?!',
  '¡Llevo afán, señor!',
  '¡Devuélvame la plata!',
  '¡Qué falta de respeto!',
  '¡Me voy a pie, más bien!',
];

export const QUEJAS_HUECO = ['¡Ay, mi espalda!', '¡Despacio, que llevo huevos!', '¡Uy, ese hueco!'];
export const GRITOS_AYUDANTE = ['¡Suba que hay puesto!', '¡Centro, centro!', '¡Hay puesto, hay puesto!'];
export const GRITOS_SOBRECUPO = ['¡Corra pa\'trás que atrás hay puesto!', '¡Apretadito, mamita!'];
export const GRITOS_ATRACO = ['¡Quieto todo el mundo! ¡El producido!', '¡Pasando la plata, rápido!'];
export const QUEJAS_CHARCO = ['¡Me mojó, desgraciado!', '¡Ay, mi ropa!'];
export const QUEJAS_CARRETA = ['¡Mis mangos! ¡Me los paga!', '¡Ay, mis aguacates!', '¡Era el surtido del día, animal!'];
export const QUEJAS_SILLA = ['¡Esa silla estaba guardando el puesto!', '¡Mi Rimax, nooo!', '¡Oiga, ese era el parqueadero de mi cuñado!'];
export const QUEJAS_PERRO = ['¡Cuidado con el Firulais!', '¡Casi atropella al perrito!', '¡Ese perro es del barrio, respete!'];
export const QUEJAS_PIEDRA = ['¡Uy, qué piedrón!', '¡Se nos cae la buseta!'];
export const APROVECHAN = ['¡Yo también me bajo aquí!', '¡Aprovecho y me bajo!', '¡Déjeme ahí también, mijo!'];

export interface BarrioDef {
  id: 'rola' | 'paisa' | 'cali' | 'costa';
  nombre: string;
  cielo: number;
  niebla: number;
  anden: string;
  fachadas: string[]; // colores base de fachada para el arte de respaldo
  luz: number;
}

export const BARRIOS: BarrioDef[] = [
  { id: 'rola', nombre: 'La Rola', cielo: 0xb9c4cc, niebla: 0xb9c4cc, anden: '#9a958c', fachadas: ['#a4553a', '#b8633f', '#8f4a33', '#d7cfc0'], luz: 0.85 },
  { id: 'cali', nombre: 'La Sucursal', cielo: 0x8fd3ff, niebla: 0xbfe6ff, anden: '#c9b48f', fachadas: ['#f2c14e', '#f78154', '#4d9de0', '#e15554'], luz: 1.15 },
  { id: 'paisa', nombre: 'El Morro Paisa', cielo: 0xa7d8f0, niebla: 0xcfe9f5, anden: '#b5aa98', fachadas: ['#ff7f50', '#3bb273', '#7768ae', '#f6d55c'], luz: 1.0 },
  { id: 'costa', nombre: 'El Malecón', cielo: 0x9ee8f0, niebla: 0xf3e3c3, anden: '#e3d3b0', fachadas: ['#f7b2bd', '#9ad1d4', '#fcd581', '#c1e3a5'], luz: 1.2 },
];
