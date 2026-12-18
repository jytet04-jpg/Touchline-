import React, { useEffect, useState } from 'react';
import {
  Download,
  Gauge,
  Home,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BlockMode, GameSettings, GameState, GameStats } from '../game/types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const SPEED_PRESETS = [0.6, 1.0, 1.5, 2.0, 2.5];

function getSpeedLabel(speed: number): string {
  if (speed < 0.75) return 'Çok Yavaş';
  if (speed < 0.95) return 'Rahat';
  if (speed <= 1.15) return 'Normal';
  if (speed <= 1.55) return 'Hızlı';
  if (speed <= 2.15) return 'Çok Hızlı';
  return 'Ekstrem';
}

interface SpeedControlBlockProps {
  speed: number;
  progressiveSpeed: boolean;
  onSpeedChange: (val: number) => void;
  onProgressiveChange: (val: boolean) => void;
  compact?: boolean;
}

const SpeedControlBlock: React.FC<SpeedControlBlockProps> = ({
  speed,
  progressiveSpeed,
  onSpeedChange,
  onProgressiveChange,
  compact = false,
}) => {
  const clampSpeed = (v: number) => Math.round(Math.min(3.0, Math.max(0.4, v)) * 10) / 10;

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
      <div className="flex items-baseline justify-between">
        <div className="flex items-center gap-1.5 text-slate-800">
          <Gauge className="h-4 w-4 text-rose-600 shrink-0" />
          <span className="text-sm font-semibold">Oyun Hızı</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-xs font-medium text-slate-500">{getSpeedLabel(speed)}</span>
          <span className="font-display text-lg font-extrabold text-rose-600 tabular-nums">
            {speed.toFixed(1)}x
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSpeedChange(clampSpeed(speed - 0.1))}
          aria-label="Hızı azalt"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900/8 text-slate-800 transition-colors hover:bg-slate-900/15 active:scale-95"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <input
          type="range"
          min={0.4}
          max={3.0}
          step={0.1}
          value={speed}
          onChange={(e) => onSpeedChange(clampSpeed(parseFloat(e.target.value)))}
          aria-label="Hız kaydırıcısı"
          className="speed-slider flex-1"
        />

        <button
          type="button"
          onClick={() => onSpeedChange(clampSpeed(speed + 0.1))}
          aria-label="Hızı artır"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900/8 text-slate-800 transition-colors hover:bg-slate-900/15 active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {SPEED_PRESETS.map((preset) => {
          const active = Math.abs(speed - preset) < 0.05;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onSpeedChange(preset)}
              className={`rounded-lg py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap transition-all ${
                active
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-900/6 text-slate-700 hover:bg-slate-900/12'
              }`}
            >
              {preset.toFixed(1)}x
            </button>
          );
        })}
      </div>

      <label className="flex cursor-pointer items-center justify-between pt-0.5 select-none">
        <span className="text-xs font-medium text-slate-600">
          Skor arttıkça kademeli hızlan
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={progressiveSpeed}
          onClick={() => onProgressiveChange(!progressiveSpeed)}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
            progressiveSpeed ? 'bg-rose-600' : 'bg-slate-300'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
              progressiveSpeed ? 'translate-x-4.5' : 'translate-x-1'
            }`}
          />
        </button>
      </label>
    </div>
  );
};

interface TopHudProps {
  gameState: GameState;
  stats: GameStats;
  settings: GameSettings;
  onSpeedChange: (val: number) => void;
  onToggleSound: () => void;
  onPause: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  gameState,
  stats,
  settings,
  onSpeedChange,
  onToggleSound,
  onPause,
}) => {
  if (gameState !== 'PLAYING') return null;

  const clampSpeed = (v: number) => Math.round(Math.min(3.0, Math.max(0.4, v)) * 10) / 10;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      {/* Left: Live speed stepper */}
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-lg bg-white/55 px-1 py-1 backdrop-blur-md shadow-xs">
        <button
          type="button"
          onClick={() => onSpeedChange(clampSpeed(settings.speedMultiplier - 0.1))}
          aria-label="Hızı düşür"
          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-800 transition-colors hover:bg-white/70 active:scale-95"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[40px] text-center font-display text-xs font-bold text-slate-900 tabular-nums">
          {stats.effectiveSpeed.toFixed(1)}x
        </span>
        <button
          type="button"
          onClick={() => onSpeedChange(clampSpeed(settings.speedMultiplier + 0.1))}
          aria-label="Hızı artır"
          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-800 transition-colors hover:bg-white/70 active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Center: Big red/crimson tabular score + 3 stars */}
      <div className="flex flex-col items-center">
        <div className="font-display text-[40px] leading-none font-extrabold text-[#e11d48] tabular-nums drop-shadow-[0_2px_6px_rgba(255,255,255,0.8)]">
          {stats.score}
        </div>
        <div className="mt-1 flex items-center gap-1">
          {[1, 2, 3].map((idx) => {
            const earned = stats.stars >= idx;
            return (
              <Star
                key={idx}
                className={`h-3.5 w-3.5 transition-all duration-200 ${
                  earned
                    ? 'animate-star-pop fill-amber-400 text-amber-500 drop-shadow-[0_1px_4px_rgba(245,158,11,0.6)]'
                    : 'fill-white/35 text-white/60'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Right: Sound & Pause buttons */}
      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={settings.soundEnabled ? 'Dokunma sesini kapat' : 'Dokunma sesini aç'}
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/55 text-slate-800 backdrop-blur-md shadow-xs transition-colors hover:bg-white/80 active:scale-95"
        >
          {settings.soundEnabled ? (
            <Volume2 className="h-4 w-4" />
          ) : (
            <VolumeX className="h-4 w-4 text-rose-600" />
          )}
        </button>
        <button
          type="button"
          onClick={onPause}
          aria-label="Duraklat"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/55 text-slate-800 backdrop-blur-md shadow-xs transition-colors hover:bg-white/80 active:scale-95"
        >
          <Pause className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

interface TitleMenuProps {
  settings: GameSettings;
  bestScore: number;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onStart: () => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  settings,
  bestScore,
  onUpdateSettings,
  onStart,
}) => {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between bg-slate-950/15 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[4px]">
      <div className="flex items-center justify-between pt-1">
        <div className="text-xs font-semibold text-white drop-shadow-xs">
          Tam Ekran · Kesintisiz Akış
        </div>
        <div className="flex items-center gap-1.5">
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-white/80 px-2.5 text-xs font-bold text-slate-900 backdrop-blur-md transition-colors hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Yükle</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            aria-label={settings.soundEnabled ? 'Dokunma sesini kapat' : 'Dokunma sesini aç'}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/65 text-slate-900 backdrop-blur-md transition-colors hover:bg-white/90"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 text-rose-600" />
            )}
          </button>
        </div>
      </div>

      <div className="animate-pop-in my-auto rounded-2xl bg-white/88 p-5 shadow-xl backdrop-blur-xl">
        <div className="mb-4 text-center">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            Touchline
          </h1>
          <div className="mt-1 flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
            <span>En Yüksek: {bestScore}</span>
            <span aria-hidden="true">·</span>
            <span>D · F · J · K veya Dokun</span>
          </div>
        </div>

        <div className="border-t border-slate-900/8 pt-4">
          <SpeedControlBlock
            speed={settings.speedMultiplier}
            progressiveSpeed={settings.progressiveSpeed}
            onSpeedChange={(val) => onUpdateSettings({ speedMultiplier: val })}
            onProgressiveChange={(val) => onUpdateSettings({ progressiveSpeed: val })}
          />
        </div>

        <div className="mt-3.5 border-t border-slate-900/8 pt-3.5">
          <div className="mb-1.5 text-xs font-semibold text-slate-700">Blok Modu</div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900/6 p-1">
            {(
              [
                { id: 'mixed', label: 'Karma (Kısa + Uzun)' },
                { id: 'tap_only', label: 'Sadece Tıklama' },
              ] as { id: BlockMode; label: string }[]
            ).map((opt) => {
              const active = settings.blockMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ blockMode: opt.id })}
                  className={`rounded-lg py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="mt-3.5 flex cursor-pointer items-center justify-between border-t border-slate-900/8 pt-3.5 select-none">
          <span className="text-xs font-medium text-slate-600">
            Şerit harf ipuçları (D F J K)
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showKeyHints}
            onClick={() => onUpdateSettings({ showKeyHints: !settings.showKeyHints })}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              settings.showKeyHints ? 'bg-rose-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                settings.showKeyHints ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </button>
        </label>

        <button
          type="button"
          onClick={onStart}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-3.5 font-display text-base font-bold text-white shadow-md shadow-rose-600/25 transition-all hover:bg-rose-500 active:scale-[0.98]"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Oyuna Başla</span>
        </button>
      </div>

      <div className="pb-1 text-center text-[11px] font-medium text-white/90 drop-shadow-xs">
        Tuş kaçırsanız bile oyun durmaz · Hızı üstten anında değiştirebilirsiniz
      </div>
    </div>
  );
};

interface PauseModalProps {
  settings: GameSettings;
  score: number;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  settings,
  score,
  onUpdateSettings,
  onResume,
  onRestart,
  onMainMenu,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-sm">
      <div className="animate-pop-in w-full rounded-2xl bg-white/92 p-4 shadow-xl backdrop-blur-xl">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900">Duraklatıldı</h2>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            Skor: {score}
          </span>
        </div>

        <div className="border-t border-slate-900/8 pt-3">
          <SpeedControlBlock
            compact
            speed={settings.speedMultiplier}
            progressiveSpeed={settings.progressiveSpeed}
            onSpeedChange={(val) => onUpdateSettings({ speedMultiplier: val })}
            onProgressiveChange={(val) => onUpdateSettings({ progressiveSpeed: val })}
          />
        </div>

        <div className="mt-3 border-t border-slate-900/8 pt-3">
          <div className="mb-1.5 text-xs font-semibold text-slate-700">Blok Modu</div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900/6 p-1">
            {(
              [
                { id: 'mixed', label: 'Karma (Kısa + Uzun)' },
                { id: 'tap_only', label: 'Sadece Tıklama' },
              ] as { id: BlockMode; label: string }[]
            ).map((opt) => {
              const active = settings.blockMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ blockMode: opt.id })}
                  className={`rounded-lg py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="mt-3 flex cursor-pointer items-center justify-between border-t border-slate-900/8 pt-3 select-none">
          <span className="text-xs font-medium text-slate-600">
            Şerit harf ipuçları (D F J K)
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showKeyHints}
            onClick={() => onUpdateSettings({ showKeyHints: !settings.showKeyHints })}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              settings.showKeyHints ? 'bg-rose-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                settings.showKeyHints ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </button>
        </label>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 font-display text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-500 active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Devam Et</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900/8 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-900/14"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Sıfırla</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900/8 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-900/14"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Ana Menü</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
