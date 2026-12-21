import cafeMadridImg from '../assets/images/cafe_madrid_lesson_1797870202498.jpg';
import tokyoStationImg from '../assets/images/tokyo_station_lesson_1797870202001.jpg';
import parisMarketImg from '../assets/images/paris_market_lesson_1797870203343.jpg';
import type {
  ActivityCheckpointRow,
  ActivityRow,
  CheckpointQuestionRow,
  VideoRow,
} from '../types/database';
import { TRUE_FALSE_OPTIONS } from '../types/database';

export interface SeedPayload {
  videos: VideoRow[];
  activities: ActivityRow[];
  checkpoints: ActivityCheckpointRow[];
  questions: CheckpointQuestionRow[];
}

export const INITIAL_SEED: SeedPayload = {
  videos: [
    {
      id: 'vid-madrid-terraza',
      title: 'Tarde de café en una terraza de Madrid',
      imagekit_file_id: 'ik_file_madrid_001',
      imagekit_path: '/videos/espanol/madrid-terraza-b1.mp4',
      video_url: 'https://ik.imagekit.io/linguaframe-demo/videos/espanol/madrid-terraza-b1.mp4',
      duration_seconds: 96,
      thumbnail_url: cafeMadridImg,
      language: 'Español',
      level: 'B1',
      created_at: '2026-02-14T10:30:00.000Z',
    },
    {
      id: 'vid-tokyo-station',
      title: 'Indicaciones en la estación de Tokio',
      imagekit_file_id: 'ik_file_tokyo_002',
      imagekit_path: '/videos/japones/tokyo-station-a2.mp4',
      video_url: 'https://ik.imagekit.io/linguaframe-demo/videos/japones/tokyo-station-a2.mp4',
      duration_seconds: 84,
      thumbnail_url: tokyoStationImg,
      language: 'Japonés',
      level: 'A2',
      created_at: '2026-02-20T14:15:00.000Z',
    },
    {
      id: 'vid-paris-boulangerie',
      title: 'Mañana en una panadería de París',
      imagekit_file_id: 'ik_file_paris_003',
      imagekit_path: '/videos/frances/paris-boulangerie-b2.mp4',
      video_url: 'https://ik.imagekit.io/linguaframe-demo/videos/frances/paris-boulangerie-b2.mp4',
      duration_seconds: 90,
      thumbnail_url: parisMarketImg,
      language: 'Francés',
      level: 'B2',
      created_at: '2026-03-02T09:00:00.000Z',
    },
  ],
  activities: [
    {
      id: 'act-madrid-pedidos',
      slug: 'cafe-en-madrid-pedidos-corteses',
      video_id: 'vid-madrid-terraza',
      title: 'Pedir en una cafetería de Madrid',
      is_published: true,
      description:
        'Practica fórmulas cotidianas para sentarse en la terraza, pedir café y solicitar la cuenta en español peninsular.',
      language: 'Español',
      level: 'B1',
      created_at: '2026-02-15T11:00:00.000Z',
    },
    {
      id: 'act-tokyo-andenes',
      slug: 'direcciones-estacion-tokio',
      video_id: 'vid-tokyo-station',
      title: 'Orientarse en la estación de Tokio',
      is_published: true,
      description:
        'Comprende números de andén, puertas de acceso y confirmaciones corteses en un diálogo breve de viaje.',
      language: 'Japonés',
      level: 'A2',
      created_at: '2026-02-21T16:40:00.000Z',
    },
    {
      id: 'act-paris-panaderia',
      slug: 'compras-panaderia-paris',
      video_id: 'vid-paris-boulangerie',
      title: 'Compras matinales en París',
      is_published: true,
      description:
        'Escucha expresiones idiomáticas de mostrador, condicional de cortesía y precios en francés conversacional.',
      language: 'Francés',
      level: 'B2',
      created_at: '2026-03-03T12:20:00.000Z',
    },
    {
      id: 'act-madrid-vocabulario',
      slug: 'madrid-terraza-vocabulario-b1',
      video_id: 'vid-madrid-terraza',
      title: 'Repaso de vocabulario social en Madrid',
      is_published: false,
      description:
        'Segunda actividad reutilizando el mismo video de Madrid, centrada en planes y conectores de conversación.',
      language: 'Español',
      level: 'B1',
      created_at: '2026-03-08T08:45:00.000Z',
    },
  ],
  checkpoints: [
    // Actividad 1: Madrid
    {
      id: 'cp-mad-1',
      activity_id: 'act-madrid-pedidos',
      timestamp_seconds: 12,
      order_index: 0,
    },
    {
      id: 'cp-mad-2',
      activity_id: 'act-madrid-pedidos',
      timestamp_seconds: 38,
      order_index: 1,
    },
    {
      id: 'cp-mad-3',
      activity_id: 'act-madrid-pedidos',
      timestamp_seconds: 72,
      order_index: 2,
    },
    // Actividad 2: Tokio
    {
      id: 'cp-tok-1',
      activity_id: 'act-tokyo-andenes',
      timestamp_seconds: 22,
      order_index: 0,
    },
    {
      id: 'cp-tok-2',
      activity_id: 'act-tokyo-andenes',
      timestamp_seconds: 56,
      order_index: 1,
    },
    // Actividad 3: París
    {
      id: 'cp-par-1',
      activity_id: 'act-paris-panaderia',
      timestamp_seconds: 24,
      order_index: 0,
    },
    {
      id: 'cp-par-2',
      activity_id: 'act-paris-panaderia',
      timestamp_seconds: 58,
      order_index: 1,
    },
    {
      id: 'cp-par-3',
      activity_id: 'act-paris-panaderia',
      timestamp_seconds: 78,
      order_index: 2,
    },
    // Actividad 4: Reutilización de Madrid (borrador)
    {
      id: 'cp-mad-rep-1',
      activity_id: 'act-madrid-vocabulario',
      timestamp_seconds: 30,
      order_index: 0,
    },
  ],
  questions: [
    {
      id: 'q-mad-1',
      checkpoint_id: 'cp-mad-1',
      question_type: 'true_false',
      prompt: 'Elena propone sentarse dentro de la cafetería porque hace frío.',
      options_json: TRUE_FALSE_OPTIONS,
      correct_answer_json: { optionId: 'false' },
      explanation:
        'Al contrario: Elena dice que hace muy buena tarde y sugiere sentarse en la terraza al sol.',
    },
    {
      id: 'q-mad-2',
      checkpoint_id: 'cp-mad-2',
      question_type: 'single_choice',
      prompt: '¿Qué bebida pide Elena cuando llega el camarero?',
      options_json: [
        { id: 'opt-1', label: 'Un café solo con hielo' },
        { id: 'opt-2', label: 'Un cortado (expreso con un chorrito de leche templada)' },
        { id: 'opt-3', label: 'Una infusión de manzanilla' },
      ],
      correct_answer_json: { optionId: 'opt-2' },
      explanation:
        'La expresión «ponme un cortado» es una de las fórmulas más naturales en España para pedir café.',
    },
    {
      id: 'q-mad-3',
      checkpoint_id: 'cp-mad-3',
      question_type: 'multiple_choice',
      prompt: 'Selecciona las dos afirmaciones correctas según el final del diálogo.',
      options_json: [
        { id: 'opt-1', label: 'Acuerdan volver a quedar la semana siguiente para practicar.' },
        { id: 'opt-2', label: 'Mateo pide la cuenta porque su autobús sale en diez minutos.' },
        { id: 'opt-3', label: 'La cafetería va a cerrar inmediatamente.' },
        { id: 'opt-4', label: 'Deciden invitar a un tercer amigo esa misma tarde.' },
      ],
      correct_answer_json: { optionIds: ['opt-1', 'opt-2'] },
      explanation:
        'Usan «¿quedamos la semana que viene?» para organizar otro encuentro y Mateo solicita la cuenta por el horario del autobús.',
    },
    {
      id: 'q-tok-1',
      checkpoint_id: 'cp-tok-1',
      question_type: 'single_choice',
      prompt: 'Después de cruzar la puerta de acceso, ¿hacia dónde debe subir el viajero?',
      options_json: [
        { id: 'opt-1', label: 'Por la escalera mecánica de la derecha' },
        { id: 'opt-2', label: 'Por las escaleras de la izquierda' },
        { id: 'opt-3', label: 'Debe salir a la calle y tomar un autobús' },
      ],
      correct_answer_json: { optionId: 'opt-2' },
      explanation:
        'El empleado indica «左の階段を上がってください» (sube las escaleras que están a la izquierda).',
    },
    {
      id: 'q-tok-2',
      checkpoint_id: 'cp-tok-2',
      question_type: 'true_false',
      prompt: 'Para llegar a Shibuya desde el andén cinco es obligatorio hacer un transbordo.',
      options_json: TRUE_FALSE_OPTIONS,
      correct_answer_json: { optionId: 'false' },
      explanation:
        'El personal aclara «乗り換えはありません» (no hay necesidad de cambiar de tren).',
    },
    {
      id: 'q-par-1',
      checkpoint_id: 'cp-par-1',
      question_type: 'single_choice',
      prompt: '¿Cómo describe la clienta el tipo de baguette que desea?',
      options_json: [
        { id: 'opt-1', label: 'Une tradition bien cuite (artesanal y bien horneada)' },
        { id: 'opt-2', label: 'Une baguette blanche pas trop cuite' },
        { id: 'opt-3', label: 'Un pain aux noix coupé en tranches' },
      ],
      correct_answer_json: { optionId: 'opt-1' },
      explanation:
        '«Bien cuite» se refiere a una corteza más tostada y crujiente, muy habitual en las panaderías francesas.',
    },
    {
      id: 'q-par-2',
      checkpoint_id: 'cp-par-2',
      question_type: 'multiple_choice',
      prompt: 'Marca los dos productos adicionales que añade la clienta después de la baguette.',
      options_json: [
        { id: 'opt-1', label: 'Dos croissants recién hechos' },
        { id: 'opt-2', label: 'Un pan de masa madre (pain au levain)' },
        { id: 'opt-3', label: 'Una tarta de manzana' },
      ],
      correct_answer_json: { optionIds: ['opt-1', 'opt-2'] },
      explanation:
        'La clienta responde que no puede resistirse y pide «deux croissants et un pain au levain».',
    },
    {
      id: 'q-par-3',
      checkpoint_id: 'cp-par-3',
      question_type: 'true_false',
      prompt: 'La expresión «Et avec ceci ?» se utiliza para preguntar si el cliente desea algo más.',
      options_json: TRUE_FALSE_OPTIONS,
      correct_answer_json: { optionId: 'true' },
      explanation:
        'Es la fórmula de cortesía estándar en comercios francófonos para continuar tomando el pedido.',
    },
    {
      id: 'q-mad-rep-1',
      checkpoint_id: 'cp-mad-rep-1',
      question_type: 'true_false',
      prompt: 'El verbo «quedar» siempre significa permanecer en un lugar físico.',
      options_json: TRUE_FALSE_OPTIONS,
      correct_answer_json: { optionId: 'false' },
      explanation:
        'En el contexto «¿quedamos el jueves?», significa acordar una cita o reunirse con alguien.',
    },
  ],
};
