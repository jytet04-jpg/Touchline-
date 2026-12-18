/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { tapAudio } from './audio/pianoSynth';
import { GameCanvas } from './components/GameCanvas';
import { PauseModal, TitleMenu, TopHud } from './components/GameOverlays';
import { GameSettings, GameState, GameStats } from './game/types';

const SETTINGS_STORAGE_KEY = 'tempo_tuslari_settings_v2';
const BEST_SCORE_STORAGE_KEY = 'tempo_tuslari_best_score_v1';

const DEFAULT_SETTINGS: GameSettings = {
  speedMultiplier: 1.0,
  progressiveSpeed: false,
  soundEnabled: true,
  showKeyHints: true,
  blockMode: 'mixed',
};

const INITIAL_STATS: GameStats = {
  score: 0,
  combo: 0,
  maxCombo: 0,
  tilesHit: 0,
  stars: 0,
  effectiveSpeed: 1.0,
};

function loadInitialSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      speedMultiplier:
        typeof parsed.speedMultiplier === 'number'
          ? Math.min(3.0, Math.max(0.4, parsed.speedMultiplier))
          : DEFAULT_SETTINGS.speedMultiplier,
      blockMode: parsed.blockMode === 'tap_only' ? 'tap_only' : 'mixed',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const val = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [settings, setSettings] = useState<GameSettings>(loadInitialSettings);
  const [stats, setStats] = useState<GameStats>(INITIAL_STATS);
  const [bestScore, setBestScore] = useState<number>(loadBestScore);
  const [runKey, setRunKey] = useState(1);

  useEffect(() => {
    tapAudio.setEnabled(settings.soundEnabled);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  const handleStatsChange = useCallback(
    (nextStats: GameStats) => {
      setStats(nextStats);
      if (nextStats.score > bestScore) {
        setBestScore(nextStats.score);
        try {
          localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(nextStats.score));
        } catch {
          // Ignore storage quota errors
        }
      }
    },
    [bestScore]
  );

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleStart = useCallback(() => {
    tapAudio.unlock();
    setRunKey((k) => k + 1);
    setGameState('PLAYING');
  }, []);

  const handlePause = useCallback(() => {
    setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : prev));
  }, []);

  const handleResume = useCallback(() => {
    setGameState((prev) => (prev === 'PAUSED' ? 'PLAYING' : prev));
  }, []);

  const handleRestart = useCallback(() => {
    tapAudio.unlock();
    setRunKey((k) => k + 1);
    setGameState('PLAYING');
  }, []);

  const handleMainMenu = useCallback(() => {
    setRunKey((k) => k + 1);
    setGameState('TITLE_MENU');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGameState((prev) =>
          prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <main className="relative flex h-dvh w-screen items-center justify-center overflow-hidden bg-[#0b0d14] portrait:p-0 landscape:p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute hidden h-[75vh] w-[60vw] max-w-[560px] rounded-full bg-gradient-to-tr from-sky-500/18 via-rose-400/15 to-amber-300/18 blur-3xl landscape:block"
      />

      {/* Full-screen edge-to-edge in portrait, 9:16 vertical stage on landscape/desktop */}
      <div className="relative overflow-hidden bg-slate-900 portrait:h-full portrait:w-full portrait:rounded-none portrait:border-0 portrait:shadow-none landscape:aspect-[9/16] landscape:h-[min(94dvh,calc(94vw*16/9))] landscape:w-[min(94vw,calc(94dvh*9/16))] landscape:rounded-2xl landscape:border landscape:border-white/15 landscape:shadow-[0_24px_70px_rgba(0,0,0,0.65)]">
        <GameCanvas
          gameState={gameState}
          settings={settings}
          runKey={runKey}
          onStatsChange={handleStatsChange}
        />

        <TopHud
          gameState={gameState}
          stats={stats}
          settings={settings}
          onSpeedChange={(val) => updateSettings({ speedMultiplier: val })}
          onToggleSound={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
          onPause={handlePause}
        />

        {gameState === 'TITLE_MENU' && (
          <TitleMenu
            settings={settings}
            bestScore={bestScore}
            onUpdateSettings={updateSettings}
            onStart={handleStart}
          />
        )}

        {gameState === 'PAUSED' && (
          <PauseModal
            settings={settings}
            score={stats.score}
            onUpdateSettings={updateSettings}
            onResume={handleResume}
            onRestart={handleRestart}
            onMainMenu={handleMainMenu}
          />
        )}
      </div>
    </main>
  );
}
