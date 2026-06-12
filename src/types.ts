export interface VocabItem {
  pt: string;
  en: string;
  ptFrase?: string;
  enigma?: string;
}

export interface IdiomItem {
  phrase: string;
  key: string;
  wrong: string[];
}

export interface Enemy {
  baseX: number;
  x: number;
  y: number;
  speed: number;
  spdOff: number;
  amp: number;
  phase: number;
  word: string;
  ptWord: string;
  isCorrect: boolean;
  radius: number;
  angle: number;
  angVel: number;
  spinAngle: number;
  spinSpeed: number;
}

export interface Bullet {
  x: number;
  y: number;
  vy: number;
  radius: number;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  size: number;
  color: string;
}

export interface FloatingFeedback {
  text: string;
  color: string;
  x: number;
  y: number;
  life: number;
}

export interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  tw: number;
  spd: number;
}

export interface NebulaStar {
  x: number;
  y: number;
  r: number;
  color: string;
  tw: number;
  spd: number;
  pulse: number;
}

export interface BossOptionShip {
  x: number;
  y: number;
  targetY: number;
  word: string;
  isAnswer: boolean;
  alive: boolean;
  phase: number;
  angle: number;
}

export interface BossShipState {
  active: boolean;
  x: number;
  y: number;
  targetY: number;
  health: number;
  maxHealth: number;
  idiom: IdiomItem | null;
  optionShips: BossOptionShip[];
  timer: number;
  maxTimer: number;
  enterDone: boolean;
  angle: number;
  flashTimer: number;
  nextAt: number;
}

export interface PlayerManeuver {
  t: number;
  maxH: number;
}

export interface PlayerPlane {
  x: number;
  y: number;
  baseY: number;
  vx: number;
  shootCD: number;
  maneuver: PlayerManeuver | null;
}
