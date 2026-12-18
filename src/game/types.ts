export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED';

export type TileKind = 'tap' | 'hold';

export type TileStatus = 'active' | 'holding' | 'cleared';

export interface Tile {
  id: number;
  lane: number; // 0 | 1 | 2 | 3
  kind: TileKind;
  status: TileStatus;
  /** Y position of the bottom edge of the tile in logical canvas units (0..960) */
  yBottom: number;
  /** Height of the tile in logical canvas units */
  height: number;
  /** 0..1 progress filled while holding a 'hold' tile */
  holdProgress: number;
  /** Accumulated bonus ticks already awarded during hold */
  holdTicksAwarded: number;
  /** Opacity fade after being cleared */
  clearedAlpha: number;
  /** Flash intensity on hit */
  hitFlash: number;
}

export interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  isStar: boolean;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface BokehOrb {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  alpha: number;
}

export interface LaneFlash {
  lane: number;
  alpha: number;
  color: string;
}

export type BlockMode = 'mixed' | 'tap_only';

export interface GameSettings {
  speedMultiplier: number; // 0.4 to 3.0
  progressiveSpeed: boolean;
  soundEnabled: boolean;
  showKeyHints: boolean;
  blockMode: BlockMode;
}

export interface GameStats {
  score: number;
  combo: number;
  maxCombo: number;
  tilesHit: number;
  stars: number; // 0..3
  effectiveSpeed: number;
}
