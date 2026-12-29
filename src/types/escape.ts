export type ChallengeType = 'choice' | 'text';

export interface Challenge {
  id: string;
  label: string;
  type: ChallengeType;
  question: string;
  options: string[];
  correctIndex: number;
  acceptedAnswers: string[];
  hint: string;
  explanation: string;
  x: number;
  y: number;
}

export interface Room {
  id: string;
  title: string;
  location: string;
  topic: string;
  intro: string;
  imageKey: RoomImageKey;
  customImageUrl?: string;
  headerX?: number;
  headerY?: number;
  challenges: Challenge[];
}

export type RoomImageKey =
  | 'city_highway'
  | 'duo_highway_overpass'
  | 'server_datacenter'
  | 'duo_fiber_tower'
  | 'palms_apartments'
  | 'duo_apt_vestibule'
  | 'hotel_lobby'
  | 'duo_intercom_gate'
  | 'skyline_garage'
  | 'duo_security_booth'
  | 'duo_concierge_desk'
  | 'penthouse_exit'
  | 'addressing'
  | 'devices'
  | 'paradigms'
  | 'protocols'
  | 'finale';

export interface EscapeRoomConfig {
  id: string;
  ownerId: string;
  title: string;
  subtitle: string;
  penaltySeconds: number;
  allowStudySheet: boolean;
  customHeroImageUrl?: string;
  rooms: Room[];
}

export type AppScreen = 'TITLE' | 'PLAYING' | 'VICTORY' | 'TEACHER';

export interface GameProgress {
  playerName: string;
  currentRoomIndex: number;
  solvedIds: string[];
  hintsUsedIds: string[];
  mistakes: number;
  totalPenaltySeconds: number;
  startedAt: number;
  finishedAt: number | null;
}

/**
 * Shared limits synchronized verbatim with firebase-blueprint.json and firestore.rules
 */
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]{4,64}$/,
  TITLE_MAX: 100,
  SUBTITLE_MAX: 160,
  MIN_PENALTY_SECONDS: 5,
  MAX_PENALTY_SECONDS: 180,
  MIN_ROOMS: 1,
  MAX_ROOMS: 16,
  ROOM_TITLE_MAX: 80,
  ROOM_LOCATION_MAX: 80,
  ROOM_TOPIC_MAX: 80,
  ROOM_INTRO_MAX: 500,
  MIN_CHALLENGES: 1,
  MAX_CHALLENGES: 8,
  CHALLENGE_LABEL_MAX: 60,
  QUESTION_MAX: 450,
  OPTION_MAX: 220,
  OPTIONS_COUNT: 4,
  ACCEPTED_ANSWERS_MAX: 6,
  ANSWER_MAX: 80,
  HINT_MAX: 350,
  EXPLANATION_MAX: 450,
  CUSTOM_IMAGE_MAX_CHARS: 200_000,
} as const;

export const HERO_IMAGE_URL = '/src/assets/images/hero_vice_net_1797023760677.jpg';
export const SCHOOL_LOGO_URL = '/assets/aistudio/logo_554fadb3.png';
export const MUSIC_URL = '/assets/aistudio/colonnasonora_60722344.mp3';
export const TEACHER_SIGNATURE_URL = '/assets/aistudio/image_eee061d3.png';

export const ROOM_IMAGE_MAP: Record<RoomImageKey, string> = {
  city_highway: '/src/assets/images/real_city_highway_1797029386482.jpg',
  duo_highway_overpass: '/src/assets/images/duo_highway_overpass_1797031992620.jpg',
  server_datacenter: '/src/assets/images/real_server_datacenter_1797029388301.jpg',
  duo_fiber_tower: '/src/assets/images/duo_fiber_tower_1797031994165.jpg',
  palms_apartments: '/src/assets/images/real_palms_apartments_1797029389324.jpg',
  duo_apt_vestibule: '/src/assets/images/duo_apt_vestibule_1797031996059.jpg',
  hotel_lobby: '/src/assets/images/real_hotel_lobby_1797029389720.jpg',
  duo_intercom_gate: '/src/assets/images/duo_intercom_gate_1797031997254.jpg',
  skyline_garage: '/assets/aistudio/Lab51_0622256b.png',
  duo_security_booth: '/src/assets/images/duo_security_booth_1797031998307.jpg',
  duo_concierge_desk: '/src/assets/images/duo_concierge_desk_1797031998283.jpg',
  penthouse_exit: '/src/assets/images/real_penthouse_exit_1797029391655.jpg',
  addressing: '/src/assets/images/room_addressing_1797023764428.jpg',
  paradigms: '/src/assets/images/room_paradigms_1797023763943.jpg',
  devices: '/src/assets/images/room_devices_1797023765449.jpg',
  protocols: '/src/assets/images/room_protocols_1797023768848.jpg',
  finale: '/src/assets/images/room_finale_1797023766588.jpg',
};

export const ROOM_IMAGE_LABELS: Record<RoomImageKey, string> = {
  city_highway: 'Metropoli e skyline al tramonto',
  duo_highway_overpass: 'Svincolo stradale con i protagonisti',
  server_datacenter: 'Centrale switch e fibra ottica',
  duo_fiber_tower: 'Torre fibra costiera con i protagonisti',
  palms_apartments: 'Facciata Art Deco Lido Apartments',
  duo_apt_vestibule: 'Androne e casellario con i protagonisti',
  hotel_lobby: 'Hall Grand Hotel Vice',
  duo_intercom_gate: 'Citofono Palm Grove con i protagonisti',
  skyline_garage: 'Laboratorio informatico 4DQ (Vice City Net)',
  duo_security_booth: 'Varco badge parcheggio con i protagonisti',
  duo_concierge_desk: 'Portineria Starlight con i protagonisti',
  penthouse_exit: 'Attico panoramico e uscita finale',
  addressing: 'Motel e postazione di rete Ocean Drive',
  paradigms: 'Studio Client-Server e Peer-to-Peer',
  devices: 'Centrale Leonida (classico)',
  protocols: 'Hub logistico del porto (classico)',
  finale: 'Terrazza Starlight (classico)',
};

export const ALL_ROOM_IMAGE_KEYS: RoomImageKey[] = [
  'city_highway',
  'duo_highway_overpass',
  'server_datacenter',
  'duo_fiber_tower',
  'palms_apartments',
  'duo_apt_vestibule',
  'hotel_lobby',
  'duo_intercom_gate',
  'skyline_garage',
  'duo_security_booth',
  'duo_concierge_desk',
  'penthouse_exit',
  'addressing',
  'paradigms',
  'devices',
  'protocols',
  'finale',
];
