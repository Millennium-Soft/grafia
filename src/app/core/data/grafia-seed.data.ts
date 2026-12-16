import {
  AppSettings,
  Contest,
  CURRENT_SCHEMA_VERSION,
  GrafiaDatabaseSnapshot,
  Institution,
  Participant,
  WordEntry,
} from '../domain';
import { normalizeSpanishWord } from '../../shared/utils/text.utils';

export const DEFAULT_INSTITUTION_ID = 'inst_grafia_demo';

const SEED_TIMESTAMP = '2026-01-01T00:00:00.000Z';

interface LegacyWordSeed {
  idx: number;
  pal: string;
  defin: string;
  notes?: string;
}

/**
 * Dataset original preservado de OrtoMauxi (100 registros).
 * Registros 1-50: vocabulario único original (con notas de revisión ortográfica donde aplica).
 * Registros 51-100: registros de relleno repetidos en el código original (marcados como incompletos/inactivos).
 * No se inventa contenido académico.
 */
const LEGACY_WORDS: LegacyWordSeed[] = [
  { idx: 1, pal: 'Explicación', defin: 'Aclaración' },
  { idx: 2, pal: 'Argüir', defin: 'Argumentar a favor o en contra de algo' },
  { idx: 3, pal: 'Ambigüedad', defin: 'Doble sentido, equívoco' },
  { idx: 4, pal: 'Intemperie', defin: 'Estar al aire libre sin protección' },
  { idx: 5, pal: 'Esparadrapo', defin: 'Cinta adhesiva para sujetar vendajes' },
  { idx: 6, pal: 'Inmarcesible', defin: 'inmarchitable' },
  { idx: 7, pal: 'Ciempiés', defin: 'Insecto invertebrado terrestre' },
  {
    idx: 8,
    pal: 'Paréntesis',
    defin: 'Signo ortográfico para separar un comentario o expliación',
    notes: 'Definición original contiene errata ("expliación").',
  },
  { idx: 9, pal: 'Acápite', defin: 'Párrafo' },
  { idx: 10, pal: 'Reflexión', defin: 'Pensamiento con atención de algo' },
  { idx: 11, pal: 'Halterofilia', defin: 'Levantamiento de pesas' },
  {
    idx: 12,
    pal: 'Teodolito',
    defin: 'Instrumento del topografo',
    notes: 'Definición original sin tilde en "topógrafo".',
  },
  { idx: 13, pal: 'Inocular', defin: 'Inyectar, vacunar' },
  { idx: 14, pal: 'Extintor', defin: 'Aparato portátil para apagar incendios' },
  { idx: 15, pal: 'Estupefacto', defin: 'Sorprendido, asombrado, desconcertado' },
  { idx: 16, pal: 'Discernir', defin: 'Distinguir, diferenciar' },
  { idx: 17, pal: 'Omnisciente', defin: 'Sabe y conoce todo' },
  { idx: 18, pal: 'Circunspecto', defin: 'Prudente, mesurado, discreto' },
  {
    idx: 19,
    pal: 'Magnificencia',
    defin: 'Suntosidad y lujo',
    notes: 'Definición original contiene errata ("Suntosidad").',
  },
  { idx: 20, pal: 'Dilucidar', defin: 'Aclarar, resolver o explicar una duda' },
  { idx: 21, pal: 'Atrayente', defin: 'Que atrae' },
  {
    idx: 22,
    pal: 'Beligerante',
    defin: 'Belicioso, aguerrido, pleitista, peleón',
    notes: 'Definición original contiene errata ("Belicioso").',
  },
  { idx: 23, pal: 'Inaudible', defin: 'Que no se oye' },
  { idx: 24, pal: 'Hallazgo', defin: 'Descubrimiento' },
  { idx: 25, pal: 'Soez', defin: 'Grosero, ofensivo' },
  { idx: 26, pal: 'Intersección', defin: 'Cruce' },
  { idx: 27, pal: 'Infestar', defin: 'Invadir de plagas' },
  { idx: 28, pal: 'Infectar', defin: 'Transmitir una enfermedad' },
  {
    idx: 29,
    pal: 'Afecto',
    defin: 'Aprecio a afición',
    notes: 'Definición original contiene errata ("a afición" por "o afición").',
  },
  { idx: 30, pal: 'Efecto', defin: 'Producto de una causa' },
  { idx: 31, pal: 'Aprender', defin: 'Adquirir conocimiento' },
  { idx: 32, pal: 'Aprehender', defin: 'Detener a una persona por un delito' },
  { idx: 33, pal: 'Bello', defin: 'Que tiene belleza' },
  { idx: 34, pal: 'Vello', defin: 'Pelo corto y suave' },
  { idx: 35, pal: 'Hay', defin: 'Verbo haber conjugado' },
  { idx: 36, pal: '¡Ay!', defin: 'Interjección de pena o dolor' },
  { idx: 37, pal: 'Ola', defin: 'Onda superficial del agua' },
  { idx: 38, pal: 'Hola', defin: 'Expresión de saludo' },
  { idx: 39, pal: 'Arroyo', defin: 'Caudal de agua' },
  {
    idx: 40,
    pal: 'Arollo',
    defin: 'De arrollar, atropellar',
    notes: 'Palabra original posiblemente con errata ("Arollo" por "Arrollo").',
  },
  { idx: 41, pal: 'Botar', defin: 'Echar, arrojar' },
  { idx: 42, pal: 'Votar', defin: 'Elegir, consultar' },
  { idx: 43, pal: 'Beso', defin: 'Toque que se hace con los labios juntos' },
  { idx: 44, pal: 'Bezo', defin: 'Labio grueso' },
  { idx: 45, pal: 'Encauzar', defin: 'Cauce de una corriente de agua' },
  { idx: 46, pal: 'Encausar', defin: 'Proceder judicialmente contra una persona' },
  { idx: 47, pal: 'Losa', defin: 'Piedra grande y plana' },
  { idx: 48, pal: 'Loza', defin: 'Barro fino para hacer vajillas' },
  { idx: 49, pal: 'Laso', defin: 'Cansado, débil' },
  { idx: 50, pal: 'Lazo', defin: 'Cinta para adornar' },
  ...Array.from({ length: 50 }, (_, offset) => ({
    idx: 51 + offset,
    pal: 'Intemperie',
    defin: 'Estar al aire libre sin protección',
    notes: 'Registro de relleno heredado (duplicado de ficha #4). Pendiente de reemplazo.',
  })),
];

export function createInitialSnapshot(): GrafiaDatabaseSnapshot {
  const defaultInstitution: Institution = {
    id: DEFAULT_INSTITUTION_ID,
    name: 'Institución Educativa Modelo',
    slug: 'institucion-modelo',
    description:
      'Entorno institucional inicial configurable. Personaliza el nombre, logotipo y colores corporativos desde el módulo de Instituciones.',
    logoUrl: '',
    branding: {
      primaryColor: '#1E3A8A',
      secondaryColor: '#0F172A',
      accentColor: '#F59E0B',
    },
    contact: {
      email: 'contacto@institucion-ejemplo.edu',
      phone: '',
      website: '',
      city: '',
      country: 'Colombia',
    },
    preferences: {
      defaultProfile: 'bachillerato',
      showGrafiaWatermark: true,
      locale: 'es-CO',
      timezone: 'America/Bogota',
    },
    status: 'active',
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  };

  const words: WordEntry[] = LEGACY_WORDS.map((item) => {
    const isFiller = item.idx > 50;
    const isHomophonePair = item.idx >= 27 && item.idx <= 50;
    return {
      id: `word_seed_${String(item.idx).padStart(3, '0')}`,
      institutionId: DEFAULT_INSTITUTION_ID,
      legacyIndex: item.idx,
      word: item.pal,
      normalizedWord: normalizeSpanishWord(item.pal),
      definition: item.defin,
      example: '',
      category: isFiller
        ? 'Relleno heredado'
        : isHomophonePair
          ? 'Homófonos y parónimos'
          : 'Vocabulario general',
      educationLevel: 'general',
      difficulty: item.idx <= 26 ? 'intermedia' : 'basica',
      notes: item.notes ?? '',
      isIncomplete: isFiller || Boolean(item.notes),
      status: isFiller ? 'inactive' : 'active',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    };
  });

  const activeWordIds = words.filter((w) => w.status === 'active').map((w) => w.id);

  const sampleParticipants: Participant[] = [
    {
      id: 'part_seed_001',
      institutionId: DEFAULT_INSTITUTION_ID,
      firstName: 'Participante',
      lastName: 'Ejemplo 1',
      groupOrGrade: 'Grupo A',
      category: 'General',
      educationLevel: 'bachillerato',
      status: 'active',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: 'part_seed_002',
      institutionId: DEFAULT_INSTITUTION_ID,
      firstName: 'Participante',
      lastName: 'Ejemplo 2',
      groupOrGrade: 'Grupo B',
      category: 'General',
      educationLevel: 'bachillerato',
      status: 'active',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
  ];

  const sampleContest: Contest = {
    id: 'contest_seed_classic',
    institutionId: DEFAULT_INSTITUTION_ID,
    name: 'Concurso Clásico de Ortografía (Tablero 50)',
    description:
      'Concurso inicial con las 50 palabras únicas del vocabulario base en tablero numerado interactivo.',
    category: 'Ortografía General',
    educationLevel: 'bachillerato',
    visualProfile: 'bachillerato',
    scheduledDate: SEED_TIMESTAMP.slice(0, 10),
    status: 'scheduled',
    mode: 'numbered_board',
    engineType: 'classic',
    wordIds: activeWordIds,
    participantIds: sampleParticipants.map((p) => p.id),
    rules: {
      questionCount: activeWordIds.length,
      roundsCount: 1,
      timePerWordSeconds: 45,
      pointsPerCorrect: 10,
      penaltyPerWrong: 0,
      maxAttempts: 1,
      definitionVisibility: 'on_demand',
      showExpectedWordOnStage: true,
      shuffleOrder: false,
      allowWordRepeat: false,
      enableSounds: true,
      enableMusic: true,
    },
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  };

  const settings: AppSettings = {
    id: 'global_settings',
    activeInstitutionId: DEFAULT_INSTITUTION_ID,
    defaultVisualProfile: 'bachillerato',
    musicEnabled: true,
    sfxEnabled: true,
    musicVolume: 0.45,
    sfxVolume: 0.8,
    reducedMotion: false,
    highContrast: false,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: SEED_TIMESTAMP,
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: SEED_TIMESTAMP,
    appName: 'grafia',
    institutions: [defaultInstitution],
    words,
    participants: sampleParticipants,
    contests: [sampleContest],
    results: [],
    settings,
  };
}
