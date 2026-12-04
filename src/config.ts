// Parámetros de diseño de Guerra del Centavo. Todo lo "tuneable" vive aquí.
// Velocidades en km/h (se convierten a m/s con KMH), distancias en metros, plata en pesos.

export const KMH = 1 / 3.6;

export const C = {
  // Carretera
  LANE_W: 3.2,
  LANES: 3,
  RIGHT_LANE: 2,
  ROAD_HALF: 5.2,
  WALK_W: 3.2,

  // Buseta
  BUS_LEN: 9,
  BUS_W: 2.5,
  CRUCERO_INI: 42,
  CRUCERO_MAX: 105, // techo de la velocidad crucero
  CRUCERO_PASO_KMH: 6, // cuánto sube la crucero en cada nivel
  NIVEL_CADA_M: 500, // distancia entre niveles de velocidad
  GAS_EXTRA: 30,
  ACCEL: 5.5,
  BRAKE: 16,
  COAST_DECEL: 3,
  LANE_CHANGE_S: 0.22,
  INVULN_S: 1.5,
  LATAS: 3,

  // Pasajeros
  PASAJE: 3000,
  CUPO: 20,
  SOBRECUPO: 10,
  PICKUP_MAX_KMH: 15,
  PICKUP_RANGE: 7,
  BOARD_EVERY: 0.35,
  RACHA_MAX: 5,

  // Timbre y parada
  TIMBRE_MIN_S: 26,
  TIMBRE_MAX_S: 65,
  TIMBRE_APROVECHA_S: 12, // al parar, se bajan también los que iban a timbrar pronto
  GRUPO_CADA_MIN: 130,
  GRUPO_CADA_MAX: 230,
  STOP_MAX_KMH: 5,
  ALIGHT_EVERY: 0.3,
  PARADA_GRACIA_S: 3,
  DESCUENTO_BASE: 150, // $/s al vencer la gracia
  DESCUENTO_CRECE: 100, // +$/s por cada segundo extra
  DESCUENTO_POR_PAX: 100, // +$/s por cada pasajero extra esperando
  INSULTO_CADA_S: 2.4,

  // Gasolina
  TANQUE: 100,
  CONSUMO_BASE: 1.0, // por segundo a velocidad crucero inicial
  CONSUMO_RALENTI: 0.25,
  CONSUMO_SOBRECUPO: 1.2,
  TANQUEO_RATE: 25, // unidades por segundo
  PRECIO_GASOLINA: 100, // $ por unidad
  ESTACION_CADA: 900,
  ESTACION_PRIMERA: 520,
  ESTACION_LARGO: 16,
  PIMPINA_GAS: 25,
  SIN_GASOLINA_S: 3,

  // Taller
  TALLER_CADA: 1500,
  TALLER_PRECIO: 8000,

  // Obstáculos
  HUECO_LATA_KMH: 80, // el hueco es plano y se ve poco: solo daña a mucha velocidad
  SUSTO_PERRO: 800,
  PERRO_ASUSTA_M: 45, // a esta distancia el pito despierta al perro
  SUSTO_PEATON: 1000,
  MULTA_SOBRECUPO_PAX: 2000,
  MULTA_VELOCIDAD: 5000,
  RETEN_LIMITE_KMH: 50,
  CERRON_BONUS: 500,
  ROBO_PASAJERO_BONUS: 300,

  // Atracadores
  ATRACO_DESDE_M: 800,
  ATRACO_CADA_MIN: 650,
  ATRACO_CADA_MAX: 1150,
  ATRACO_PORCENTAJE: 1.0,
  ATRACO_PARADOS_S: 6,
  ATRACO_FRENO_S: 1.6,

  // Mundo
  BARRIO_LARGO: 600,
  VIEW_AHEAD: 190,
  VIEW_BEHIND: 25,
  DIFICULTAD_M: 3000,
} as const;

export const laneX = (lane: number) => (lane - 1) * C.LANE_W;
