import React, { useEffect, useRef } from 'react';
import { tapAudio } from '../audio/pianoSynth';
import {
  BokehOrb,
  GameSettings,
  GameState,
  GameStats,
  LaneFlash,
  ShockwaveRing,
  SparkleParticle,
  Tile,
} from '../game/types';

export const LOGICAL_WIDTH = 540;
const DEFAULT_LOGICAL_HEIGHT = 960;
const LANE_COUNT = 4;
const LANE_WIDTH = LOGICAL_WIDTH / LANE_COUNT;
const ALL_LANES = [0, 1, 2, 3];
const TILE_BASE_HEIGHT = 190;
const TAP_GAP = 125;
const HOLD_AFTER_GAP = 200;
const BASE_SCROLL_SPEED = 340; // logical px/sec at 1.0x

interface ThemePalette {
  skyTop: [number, number, number];
  skyMid: [number, number, number];
  skyBottom: [number, number, number];
  tileTop: [number, number, number];
  tileBottom: [number, number, number];
}

const THEMES: ThemePalette[] = [
  {
    // Phase 0: Warm Lavender / Sky / Peach + Golden-Amber Tiles
    skyTop: [122, 168, 236],
    skyMid: [228, 182, 206],
    skyBottom: [92, 146, 238],
    tileTop: [255, 190, 48],
    tileBottom: [255, 108, 12],
  },
  {
    // Phase 1: Cool Aqua / Sky / Blush + Deep Cobalt-Blue Tiles
    skyTop: [118, 214, 235],
    skyMid: [186, 229, 236],
    skyBottom: [244, 184, 205],
    tileTop: [72, 142, 255],
    tileBottom: [8, 66, 204],
  },
  {
    // Phase 2: Mint-Sky / Rose-Gold + Coral-Crimson Tiles
    skyTop: [130, 210, 226],
    skyMid: [232, 226, 216],
    skyBottom: [242, 178, 176],
    tileTop: [255, 105, 140],
    tileBottom: [212, 34, 84],
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): string {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

function lerpRgba(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number,
  alpha: number
): string {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

interface GameCanvasProps {
  gameState: GameState;
  settings: GameSettings;
  runKey: number;
  onStatsChange: (stats: GameStats) => void;
}

interface ActiveTouch {
  lane: number;
  tileId: number | null;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  settings,
  runKey,
  onStatsChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameStateRef = useRef<GameState>(gameState);
  const settingsRef = useRef<GameSettings>(settings);
  const onStatsChangeRef = useRef(onStatsChange);

  gameStateRef.current = gameState;
  settingsRef.current = settings;
  onStatsChangeRef.current = onStatsChange;

  const simRef = useRef({
    tiles: [] as Tile[],
    particles: [] as SparkleParticle[],
    shockwaves: [] as ShockwaveRing[],
    laneFlashes: [] as LaneFlash[],
    bokehOrbs: [] as BokehOrb[],
    activeTouches: new Map<number, ActiveTouch>(),
    activeMouseTileId: null as number | null,
    lastTouchTimestamp: 0,
    activeKeys: new Map<number, number | null>(),
    nextTileId: 1,
    lastSpawnLane: -1,
    tapsSinceLastHold: 0,
    nextHoldAfter: 6,
    score: 0,
    combo: 0,
    maxCombo: 0,
    tilesHit: 0,
    stars: 0,
    themeIndex: 0,
    themeBlend: 1,
    lastEmittedScore: -1,
    lastEmittedStars: -1,
    lastEmittedSpeed: -1,
    logicalHeight: DEFAULT_LOGICAL_HEIGHT,
  });

  // Initialize bokeh orbs once
  useEffect(() => {
    const orbs: BokehOrb[] = [];
    for (let i = 0; i < 18; i++) {
      orbs.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * DEFAULT_LOGICAL_HEIGHT,
        radius: 18 + Math.random() * 44,
        vx: (Math.random() - 0.5) * 14,
        vy: -12 - Math.random() * 22,
        alpha: 0.06 + Math.random() * 0.14,
      });
    }
    simRef.current.bokehOrbs = orbs;
  }, []);

  // Reset board whenever runKey changes
  useEffect(() => {
    const sim = simRef.current;
    sim.tiles = [];
    sim.particles = [];
    sim.shockwaves = [];
    sim.laneFlashes = [];
    sim.activeTouches.clear();
    sim.activeMouseTileId = null;
    sim.activeKeys.clear();
    sim.nextTileId = 1;
    sim.lastSpawnLane = -1;
    sim.tapsSinceLastHold = 0;
    sim.nextHoldAfter = 5 + Math.floor(Math.random() * 5);
    sim.score = 0;
    sim.combo = 0;
    sim.maxCombo = 0;
    sim.tilesHit = 0;
    sim.stars = 0;
    sim.themeIndex = 0;
    sim.themeBlend = 1;
    sim.lastEmittedScore = 0;
    sim.lastEmittedStars = 0;
    sim.lastEmittedSpeed = settingsRef.current.speedMultiplier;

    const spawnTileAbove = (yBottom: number) => {
      const candidates = ALL_LANES.filter((l) => l !== sim.lastSpawnLane);
      const lane = candidates[Math.floor(Math.random() * candidates.length)];
      sim.lastSpawnLane = lane;

      const tile: Tile = {
        id: sim.nextTileId++,
        lane,
        kind: 'tap',
        status: 'active',
        yBottom,
        height: TILE_BASE_HEIGHT,
        holdProgress: 0,
        holdTicksAwarded: 0,
        clearedAlpha: 1,
        hitFlash: 0,
      };
      sim.tiles.push(tile);
      sim.tapsSinceLastHold += 1;
      return tile;
    };

    // Start first tiles gracefully near upper portion with comfortable spacing
    let cursorY = 180;
    while (cursorY > -720) {
      const t = spawnTileAbove(cursorY);
      cursorY = t.yBottom - t.height - TAP_GAP;
    }

    onStatsChangeRef.current({
      score: 0,
      combo: 0,
      maxCombo: 0,
      tilesHit: 0,
      stars: 0,
      effectiveSpeed: settingsRef.current.speedMultiplier,
    });
  }, [runKey]);

  const spawnHitBurst = (x: number, y: number, color: string, count = 10) => {
    const sim = simRef.current;
    sim.shockwaves.push({
      x,
      y,
      radius: 14,
      maxRadius: 96,
      alpha: 0.72,
      color: '#ffffff',
    });
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.45;
      const speed = 70 + Math.random() * 170;
      sim.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        size: 3 + Math.random() * 5,
        alpha: 1,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
        color: i % 2 === 0 ? '#ffffff' : color,
        isStar: i % 3 === 0,
      });
    }
  };

  const handleLaneDown = (lane: number, tapY?: number): number | null => {
    if (gameStateRef.current !== 'PLAYING') return null;
    const sim = simRef.current;

    tapAudio.unlock();

    const candidates = sim.tiles
      .filter(
        (t) =>
          t.lane === lane &&
          t.status === 'active' &&
          t.yBottom > 0 &&
          t.yBottom - t.height < sim.logicalHeight
      )
      .sort((a, b) => b.yBottom - a.yBottom);

    let target: Tile | undefined;
    if (tapY !== undefined && candidates.length > 0) {
      target = candidates.find(
        (t) => tapY <= t.yBottom + 56 && tapY >= t.yBottom - t.height - 56
      );
      if (!target) {
        // Also allow tapping anywhere in the lane to trigger the lowest visible active tile
        target = candidates[0];
      }
    } else {
      target = candidates[0];
    }

    if (!target) {
      // Tapping an empty lane never ends the game; show gentle subtle lane feedback
      sim.laneFlashes.push({
        lane,
        alpha: 0.16,
        color: 'rgba(255, 255, 255, 0.5)',
      });
      sim.combo = 0;
      return null;
    }

    tapAudio.playTap(lane, target.kind === 'hold');
    target.hitFlash = 1;

    const hitX = lane * LANE_WIDTH + LANE_WIDTH / 2;
    const hitY = Math.min(sim.logicalHeight - 60, Math.max(80, target.yBottom - 36));
    const currentTheme = THEMES[sim.themeIndex % THEMES.length];
    const burstColor = `rgb(${currentTheme.tileTop.join(',')})`;

    sim.laneFlashes.push({
      lane,
      alpha: 0.25,
      color: 'rgba(255, 255, 255, 0.65)',
    });

    sim.tilesHit += 1;
    sim.combo += 1;
    if (sim.combo > sim.maxCombo) sim.maxCombo = sim.combo;

    if (target.kind === 'hold') {
      target.status = 'holding';
      sim.score += 1;
      spawnHitBurst(hitX, hitY, burstColor, 8);
      return target.id;
    } else {
      target.status = 'cleared';
      sim.score += 1;
      spawnHitBurst(hitX, hitY, burstColor, 11);
      return target.id;
    }
  };

  const handleLaneUp = (tileId: number | null) => {
    if (tileId === null) return;
    const tile = simRef.current.tiles.find((t) => t.id === tileId);
    if (tile && tile.status === 'holding') {
      tile.status = 'cleared';
    }
  };

  // Keyboard support: D, F, J, K and 1, 2, 3, 4
  useEffect(() => {
    const keyToLane = (key: string): number | null => {
      const k = key.toLowerCase();
      if (k === 'd' || k === '1') return 0;
      if (k === 'f' || k === '2') return 1;
      if (k === 'j' || k === '3') return 2;
      if (k === 'k' || k === '4') return 3;
      return null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const lane = keyToLane(e.key);
      if (lane === null) return;
      const tileId = handleLaneDown(lane);
      simRef.current.activeKeys.set(lane, tileId);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const lane = keyToLane(e.key);
      if (lane === null) return;
      const tileId = simRef.current.activeKeys.get(lane) ?? null;
      handleLaneUp(tileId);
      simRef.current.activeKeys.delete(lane);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main animation & simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(loop);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || LOGICAL_WIDTH;
      const cssH = canvas.clientHeight || DEFAULT_LOGICAL_HEIGHT;
      const logicalH = Math.max(640, (LOGICAL_WIDTH * cssH) / cssW);
      simRef.current.logicalHeight = logicalH;

      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(loop);
        return;
      }

      const scale = (cssW * dpr) / LOGICAL_WIDTH;
      ctx.save();
      ctx.scale(scale, scale);

      const sim = simRef.current;
      const state = gameStateRef.current;
      const cfg = settingsRef.current;

      const progressiveBonus = cfg.progressiveSpeed
        ? Math.min(1.0, Math.floor(sim.tilesHit / 15) * 0.04)
        : 0;
      const effectiveMultiplier = cfg.speedMultiplier + progressiveBonus;
      const scrollSpeed = BASE_SCROLL_SPEED * effectiveMultiplier;

      // Update theme phase every 35 points
      const desiredTheme = Math.floor(sim.score / 35) % THEMES.length;
      if (desiredTheme !== sim.themeIndex && sim.themeBlend >= 1) {
        sim.themeIndex = desiredTheme;
        sim.themeBlend = 0;
      }
      if (sim.themeBlend < 1) {
        sim.themeBlend = Math.min(1, sim.themeBlend + dt * 0.8);
      }

      // Star milestones (50, 140, 260)
      const nextStars =
        sim.score >= 260 ? 3 : sim.score >= 140 ? 2 : sim.score >= 50 ? 1 : 0;
      if (nextStars > sim.stars) {
        sim.stars = nextStars;
        tapAudio.playStarChime();
      }

      // Bokeh orbs
      for (const orb of sim.bokehOrbs) {
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
        if (orb.y < -orb.radius * 2) {
          orb.y = logicalH + orb.radius * 2;
          orb.x = Math.random() * LOGICAL_WIDTH;
        }
        if (orb.x < -orb.radius * 2) orb.x = LOGICAL_WIDTH + orb.radius;
        if (orb.x > LOGICAL_WIDTH + orb.radius * 2) orb.x = -orb.radius;
      }

      if (state === 'PLAYING') {
        for (const tile of sim.tiles) {
          tile.yBottom += scrollSpeed * dt;

          if (tile.hitFlash > 0) {
            tile.hitFlash = Math.max(0, tile.hitFlash - dt * 4.5);
          }

          if (tile.status === 'cleared') {
            tile.clearedAlpha = Math.max(0.28, tile.clearedAlpha - dt * 1.4);
          }

          if (tile.status === 'holding') {
            const rate = scrollSpeed / tile.height;
            tile.holdProgress = Math.min(1, tile.holdProgress + rate * dt);

            const desiredTicks = Math.floor(tile.holdProgress * 14);
            if (desiredTicks > tile.holdTicksAwarded) {
              sim.score += desiredTicks - tile.holdTicksAwarded;
              tile.holdTicksAwarded = desiredTicks;
            }

            if (Math.random() < 0.45) {
              const cx = tile.lane * LANE_WIDTH + LANE_WIDTH / 2;
              const fillTopY = Math.max(
                40,
                Math.min(logicalH - 30, tile.yBottom - tile.height * tile.holdProgress)
              );
              sim.particles.push({
                x: cx + (Math.random() - 0.5) * 32,
                y: fillTopY,
                vx: (Math.random() - 0.5) * 65,
                vy: -60 - Math.random() * 80,
                size: 3 + Math.random() * 3.5,
                alpha: 0.95,
                life: 0,
                maxLife: 0.38,
                color: '#ffffff',
                isStar: Math.random() > 0.5,
              });
            }

            if (tile.holdProgress >= 1) {
              tile.status = 'cleared';
              sim.score += 3;
              const cx = tile.lane * LANE_WIDTH + LANE_WIDTH / 2;
              const topY = Math.max(70, tile.yBottom - tile.height);
              spawnHitBurst(cx, topY, '#ffffff', 12);
            }
          }

          // Missed tiles simply pass through without ending the game!
          const yTop = tile.yBottom - tile.height;
          if (tile.status === 'active' && yTop > logicalH) {
            tile.status = 'cleared';
            tile.clearedAlpha = 0.12;
            sim.combo = 0;
          }
        }

        // Prune scrolled-out tiles
        sim.tiles = sim.tiles.filter((t) => t.yBottom - t.height < logicalH + 120);

        // Continuously spawn new tiles above the top edge
        let minTop = logicalH;
        let topmostTile: Tile | null = null;
        for (const t of sim.tiles) {
          const top = t.yBottom - t.height;
          if (top < minTop) {
            minTop = top;
            topmostTile = t;
          }
        }
        if (topmostTile) {
          minTop -= topmostTile.kind === 'hold' ? HOLD_AFTER_GAP : TAP_GAP;
        }

        while (minTop > -640) {
          if (cfg.blockMode === 'mixed' && sim.tapsSinceLastHold >= sim.nextHoldAfter) {
            // Sudden long hold block alone in its vertical span (no concurrent tap blocks)
            const holdCandidates = ALL_LANES.filter((l) => l !== sim.lastSpawnLane);
            const holdLane =
              holdCandidates[Math.floor(Math.random() * holdCandidates.length)];
            const beats = 4.0 + Math.random() * 1.4;
            const holdHeight = Math.round(TILE_BASE_HEIGHT * beats);

            sim.tiles.push({
              id: sim.nextTileId++,
              lane: holdLane,
              kind: 'hold',
              status: 'active',
              yBottom: minTop,
              height: holdHeight,
              holdProgress: 0,
              holdTicksAwarded: 0,
              clearedAlpha: 1,
              hitFlash: 0,
            });

            sim.lastSpawnLane = holdLane;
            sim.tapsSinceLastHold = 0;
            sim.nextHoldAfter = 5 + Math.floor(Math.random() * 5);
            minTop -= holdHeight + HOLD_AFTER_GAP;
          } else {
            const candidates = ALL_LANES.filter((l) => l !== sim.lastSpawnLane);
            const lane = candidates[Math.floor(Math.random() * candidates.length)];
            sim.lastSpawnLane = lane;

            sim.tiles.push({
              id: sim.nextTileId++,
              lane,
              kind: 'tap',
              status: 'active',
              yBottom: minTop,
              height: TILE_BASE_HEIGHT,
              holdProgress: 0,
              holdTicksAwarded: 0,
              clearedAlpha: 1,
              hitFlash: 0,
            });
            sim.tapsSinceLastHold += 1;
            minTop -= TILE_BASE_HEIGHT + TAP_GAP;
          }
        }
      }

      // Particles & shockwaves
      for (const p of sim.particles) {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.alpha = Math.max(0, 1 - p.life / p.maxLife);
      }
      sim.particles = sim.particles.filter((p) => p.life < p.maxLife);

      for (const sw of sim.shockwaves) {
        sw.radius += 260 * dt;
        sw.alpha = Math.max(0, sw.alpha - 2.1 * dt);
      }
      sim.shockwaves = sim.shockwaves.filter((sw) => sw.alpha > 0.02);

      for (const lf of sim.laneFlashes) {
        lf.alpha = Math.max(0, lf.alpha - 1.9 * dt);
      }
      sim.laneFlashes = sim.laneFlashes.filter((lf) => lf.alpha > 0.01);

      const roundedSpeed = Number(effectiveMultiplier.toFixed(2));
      if (
        sim.score !== sim.lastEmittedScore ||
        sim.stars !== sim.lastEmittedStars ||
        roundedSpeed !== sim.lastEmittedSpeed
      ) {
        sim.lastEmittedScore = sim.score;
        sim.lastEmittedStars = sim.stars;
        sim.lastEmittedSpeed = roundedSpeed;
        onStatsChangeRef.current({
          score: sim.score,
          combo: sim.combo,
          maxCombo: sim.maxCombo,
          tilesHit: sim.tilesHit,
          stars: sim.stars,
          effectiveSpeed: roundedSpeed,
        });
      }

      // ==========================================
      // RENDER
      // ==========================================
      const prevIdx = (sim.themeIndex - 1 + THEMES.length) % THEMES.length;
      const curTheme = THEMES[sim.themeIndex];
      const prevTheme = THEMES[prevIdx];
      const tBlend = sim.themeBlend;

      const skyGrad = ctx.createLinearGradient(0, 0, LOGICAL_WIDTH * 0.25, logicalH);
      skyGrad.addColorStop(0, lerpRgb(prevTheme.skyTop, curTheme.skyTop, tBlend));
      skyGrad.addColorStop(0.5, lerpRgb(prevTheme.skyMid, curTheme.skyMid, tBlend));
      skyGrad.addColorStop(1, lerpRgb(prevTheme.skyBottom, curTheme.skyBottom, tBlend));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, logicalH);

      for (const orb of sim.bokehOrbs) {
        const orbGrad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.radius);
        orbGrad.addColorStop(0, `rgba(255, 255, 255, ${orb.alpha})`);
        orbGrad.addColorStop(0.7, `rgba(255, 255, 255, ${orb.alpha * 0.35})`);
        orbGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const lf of sim.laneFlashes) {
        ctx.save();
        ctx.globalAlpha = lf.alpha;
        ctx.fillStyle = lf.color;
        ctx.fillRect(lf.lane * LANE_WIDTH, 0, LANE_WIDTH, logicalH);
        ctx.restore();
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 1.25;
      for (let i = 1; i < LANE_COUNT; i++) {
        const x = i * LANE_WIDTH;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, logicalH);
        ctx.stroke();
      }

      const hitGuideY = logicalH - 140;
      const guideGrad = ctx.createLinearGradient(0, hitGuideY - 30, 0, logicalH);
      guideGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      guideGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.14)');
      guideGrad.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
      ctx.fillStyle = guideGrad;
      ctx.fillRect(0, hitGuideY - 30, LOGICAL_WIDTH, 170);

      if (cfg.showKeyHints) {
        const keys = ['D', 'F', 'J', 'K'];
        ctx.font = '600 15px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < LANE_COUNT; i++) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.fillText(keys[i], i * LANE_WIDTH + LANE_WIDTH / 2, logicalH - 26);
        }
      }

      const tileTopColor = lerpRgb(prevTheme.tileTop, curTheme.tileTop, tBlend);
      const tileBottomColor = lerpRgb(prevTheme.tileBottom, curTheme.tileBottom, tBlend);

      for (const tile of sim.tiles) {
        const x = tile.lane * LANE_WIDTH + 1.5;
        const w = LANE_WIDTH - 3;
        const yTop = tile.yBottom - tile.height;
        const h = tile.height - 2;

        if (yTop > logicalH + 20 || tile.yBottom < -20) continue;

        if (tile.status === 'cleared') {
          ctx.save();
          ctx.globalAlpha = tile.clearedAlpha;
          const frostGrad = ctx.createLinearGradient(x, yTop, x, yTop + h);
          frostGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
          frostGrad.addColorStop(1, 'rgba(255, 255, 255, 0.18)');
          ctx.fillStyle = frostGrad;
          drawRoundedRect(ctx, x, yTop, w, h, 4);
          ctx.fill();

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
          continue;
        }

        ctx.save();
        ctx.shadowColor = lerpRgba(prevTheme.tileBottom, curTheme.tileBottom, tBlend, 0.34);
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 6;

        const tileGrad = ctx.createLinearGradient(x, yTop, x, yTop + h);
        tileGrad.addColorStop(0, tileTopColor);
        tileGrad.addColorStop(1, tileBottomColor);
        ctx.fillStyle = tileGrad;
        drawRoundedRect(ctx, x, yTop, w, h, 4);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.lineWidth = 1.25;
        drawRoundedRect(ctx, x + 0.5, yTop + 0.5, w - 1, h - 1, 4);
        ctx.stroke();

        if (tile.kind === 'hold') {
          const cx = x + w / 2;
          const headY = tile.yBottom - 44;
          const trackTopY = yTop + 26;

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx, headY - 16);
          ctx.lineTo(cx, trackTopY);
          ctx.stroke();

          if (tile.holdProgress > 0) {
            const fillHeight = h * tile.holdProgress;
            const fillTop = tile.yBottom - fillHeight;
            const holdFillGrad = ctx.createLinearGradient(x, fillTop, x, tile.yBottom);
            holdFillGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
            holdFillGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.42)');
            holdFillGrad.addColorStop(1, 'rgba(255, 255, 255, 0.22)');
            ctx.fillStyle = holdFillGrad;
            drawRoundedRect(ctx, x + 3, fillTop, w - 6, fillHeight - 2, 3);
            ctx.fill();

            const activeRingY = Math.min(
              logicalH - 32,
              Math.max(trackTopY, fillTop)
            );
            ctx.save();
            ctx.shadowColor = '#ffffff';
            ctx.shadowBlur = 18;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(cx, activeRingY, 15, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.fill();
            ctx.restore();
          }

          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, headY, 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle =
            tile.status === 'holding' ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.22)';
          ctx.fill();
          ctx.restore();
        }
      }

      for (const sw of sim.shockwaves) {
        ctx.save();
        ctx.globalAlpha = sw.alpha;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const p of sim.particles) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        if (p.isStar) {
          drawStar(ctx, p.x, p.y, 4, p.size * 1.4, p.size * 0.55);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const clientToLogical = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * LOGICAL_WIDTH;
      const y = ((clientY - rect.top) / rect.height) * simRef.current.logicalHeight;
      const lane = Math.max(0, Math.min(LANE_COUNT - 1, Math.floor(x / LANE_WIDTH)));
      return { x, y, lane };
    };

    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      simRef.current.lastTouchTimestamp = performance.now();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        const { lane, y } = clientToLogical(touch.clientX, touch.clientY);
        const tileId = handleLaneDown(lane, y);
        simRef.current.activeTouches.set(touch.identifier, { lane, tileId });
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
    };

    const onTouchEndOrCancel = (e: TouchEvent) => {
      e.preventDefault();
      simRef.current.lastTouchTimestamp = performance.now();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        const entry = simRef.current.activeTouches.get(touch.identifier);
        if (entry) {
          handleLaneUp(entry.tileId);
          simRef.current.activeTouches.delete(touch.identifier);
        }
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      // Ignore synthetic mouse events fired right after touch events
      if (performance.now() - simRef.current.lastTouchTimestamp < 600) return;
      if (e.button !== 0) return;
      const { lane, y } = clientToLogical(e.clientX, e.clientY);
      simRef.current.activeMouseTileId = handleLaneDown(lane, y);
    };

    const onMouseUp = () => {
      if (simRef.current.activeMouseTileId !== null) {
        handleLaneUp(simRef.current.activeMouseTileId);
        simRef.current.activeMouseTileId = null;
      }
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEndOrCancel, { passive: false });
    canvas.addEventListener('touchcancel', onTouchEndOrCancel, { passive: false });
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEndOrCancel);
      canvas.removeEventListener('touchcancel', onTouchEndOrCancel);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="block h-full w-full touch-none select-none cursor-pointer"
      aria-label="9:16 Dikey Ritim Oyun Alanı"
    />
  );
};
