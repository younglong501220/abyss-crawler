import React from 'react';
import { GameScene, Weapon } from '../types/game';
import { Volume2, VolumeX, Music, Maximize2, HelpCircle, Utensils, Shield, Sparkles } from 'lucide-react';

interface HUDProps {
  hp: number;
  maxHp: number;
  gold: number;
  dashCharges: number;
  maxDashCharges: number;
  dashRechargePct: number;
  scene: GameScene;
  floor: number;
  weapon: Weapon;
  weapons: Weapon[];
  activeWeaponIdx: number;
  combo?: number;
  comboTimer?: number;
  maxComboTimer?: number;
  playerBurnTimer?: number;
  playerFreezeTimer?: number;
  onSwitchWeapon: (idx: number) => void;
  onOpenShop: () => void;
  onOpenStats: () => void;
  onOpenHelp: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  isBgmPlaying: boolean;
  onToggleBgm: () => void;
  onToggleFullscreen: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  hp,
  maxHp,
  gold,
  dashCharges,
  maxDashCharges,
  dashRechargePct,
  scene,
  floor,
  weapon,
  weapons,
  activeWeaponIdx,
  combo = 0,
  comboTimer = 0,
  maxComboTimer = 150,
  playerBurnTimer = 0,
  playerFreezeTimer = 0,
  onSwitchWeapon,
  onOpenShop,
  onOpenStats,
  onOpenHelp,
  isMuted,
  onToggleMute,
  isBgmPlaying,
  onToggleBgm,
  onToggleFullscreen,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const isLowHp = hpPct < 30;

  const getRarityBadge = (rarity: string) => {
    switch (rarity) {
      case 'legendary':
        return 'text-amber-400 border-amber-500/50 bg-amber-950/60';
      case 'epic':
        return 'text-purple-400 border-purple-500/50 bg-purple-950/60';
      case 'rare':
        return 'text-sky-400 border-sky-500/50 bg-sky-950/60';
      default:
        return 'text-stone-300 border-stone-600/50 bg-stone-900/60';
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3 select-none">
      {/* Top Header Row */}
      <div className="ac-top flex items-start justify-between gap-4">
        {/* Left Side: HP Bar, Dash, Gold */}
        <div className="flex flex-col gap-2 pointer-events-auto">
          {/* Health Bar */}
          <div className="bg-stone-900/90 backdrop-blur border-2 border-stone-700/80 rounded-md p-2 shadow-lg min-w-[240px]">
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span className="text-red-400 font-pixel text-[10px] flex items-center gap-1">
                HP {isLowHp && <span className="animate-ping inline-block w-1.5 h-1.5 bg-red-500 rounded-full" />}
              </span>
              <span className="font-mono text-stone-200">
                {Math.ceil(hp)} / {maxHp}
              </span>
            </div>
            <div className="h-4 bg-stone-950 rounded border border-stone-800 overflow-hidden relative">
              <div
                className={`h-full transition-all duration-100 ${
                  isLowHp ? 'bg-gradient-to-r from-red-600 to-rose-500 animate-pulse' : 'bg-gradient-to-r from-red-600 to-red-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>

            {/* Active Status Effects on Player */}
            {(playerBurnTimer > 0 || playerFreezeTimer > 0) && (
              <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                {playerBurnTimer > 0 && (
                  <span className="text-[10px] bg-orange-950/90 text-orange-400 border border-orange-500/80 px-1.5 py-0.5 rounded font-bold animate-pulse flex items-center gap-1">
                    <span>🔥</span> 灼燒中 ({Math.ceil(playerBurnTimer / 60)}s)
                  </span>
                )}
                {playerFreezeTimer > 0 && (
                  <span className="text-[10px] bg-sky-950/90 text-sky-300 border border-sky-400/80 px-1.5 py-0.5 rounded font-bold flex items-center gap-1 shadow-[0_0_8px_rgba(56,189,248,0.4)]">
                    <span>❄️</span> 減速凍結 ({Math.ceil(playerFreezeTimer / 60)}s)
                  </span>
                )}
              </div>
            )}

            {/* Dash Meter */}
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-pixel text-sky-400">DASH</span>
                <div className="flex items-center gap-1 ml-1">
                  {Array.from({ length: maxDashCharges }).map((_, i) => {
                    const isCharged = i < dashCharges;
                    const isCurrentCharging = i === dashCharges;
                    return (
                      <div
                        key={i}
                        className={`w-5 h-3 rounded-sm border ${
                          isCharged
                            ? 'bg-sky-400 border-sky-300 shadow-[0_0_6px_rgba(56,189,248,0.7)]'
                            : 'bg-stone-950 border-stone-700 relative overflow-hidden'
                        }`}
                      >
                        {isCurrentCharging && (
                          <div
                            className="h-full bg-sky-600 transition-all duration-75"
                            style={{ width: `${dashRechargePct * 100}%` }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Gold Counter */}
              <div className="flex items-center gap-1.5 bg-stone-950/80 border border-amber-500/40 px-2 py-0.5 rounded text-amber-300 font-bold text-xs">
                <span>🪙</span>
                <span className="font-mono text-amber-200">{gold}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Center: Location Badge & Combo Counter */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="bg-stone-900/90 backdrop-blur border-2 border-stone-700 px-4 py-1.5 rounded shadow-lg text-center">
            <div className="text-[10px] font-pixel text-stone-400 tracking-wider">
              {scene === 'TOWN' ? 'SAFE ZONE' : `DEPTH B${floor}F`}
            </div>
            <div className="text-sm font-bold text-amber-100 flex items-center gap-1.5 mt-0.5">
              <span>{scene === 'TOWN' ? '🌴 綠洲小鎮 (Oasis Town)' : floor === 3 ? '👑 領主王座 (Abyssal Throne)' : floor === 2 ? '🔥 熾焰熔爐 (Molten Depths)' : '🌿 苔蘚石窟 (Mossy Grotto)'}</span>
            </div>
          </div>

          {/* Dynamic Combo Counter */}
          {combo > 1 && (
            <div className="animate-bounce bg-gradient-to-r from-amber-600/90 via-orange-600/90 to-red-600/90 border-2 border-yellow-300 px-3 py-1 rounded-md shadow-[0_0_15px_rgba(234,179,8,0.6)] text-center min-w-[140px]">
              <div className="flex items-center justify-center gap-1.5 text-yellow-200 font-pixel text-xs tracking-wider">
                <span>⚡</span>
                <span>COMBO x{combo}</span>
              </div>
              {/* Combo decay timer bar */}
              <div className="w-full h-1.5 bg-stone-950/80 rounded-full mt-1 overflow-hidden">
                <div
                  className="h-full bg-yellow-300 transition-all duration-75"
                  style={{ width: `${Math.max(0, Math.min(100, (comboTimer / maxComboTimer) * 100))}%` }}
                />
              </div>
              <div className="text-[9px] text-amber-100 font-bold mt-0.5">
                +{Math.min(60, Math.floor(combo / 4) * 5)}% 額外傷害加成
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Quick Action Menu & Controls */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          {scene === 'TOWN' && (
            <button
              onClick={onOpenShop}
              className="flex items-center gap-1.5 bg-amber-700/90 hover:bg-amber-600 text-amber-100 text-xs font-bold px-3 py-2 rounded border border-amber-500/60 shadow-lg cursor-pointer transition-colors active:scale-95"
              title="前往漢斯料理屋享用美食 (快捷鍵: E)"
            >
              <Utensils className="w-3.5 h-3.5" />
              <span>料理屋</span>
            </button>
          )}

          <button
            onClick={onOpenStats}
            className="flex items-center gap-1 bg-stone-800/90 hover:bg-stone-700 text-stone-200 text-xs font-semibold px-2.5 py-2 rounded border border-stone-600 shadow cursor-pointer transition-colors active:scale-95"
            title="查看屬性與裝備"
          >
            <Shield className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">屬性</span>
          </button>

          <button
            onClick={onToggleBgm}
            className={`p-2 rounded border shadow cursor-pointer transition-colors ${
              isBgmPlaying
                ? 'bg-purple-900/80 border-purple-500 text-purple-200'
                : 'bg-stone-800/90 border-stone-700 text-stone-400 hover:text-stone-200'
            }`}
            title="8-Bit 地牢音樂開關"
          >
            <Music className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onToggleMute}
            className={`p-2 rounded border shadow cursor-pointer transition-colors ${
              isMuted
                ? 'bg-rose-950/80 border-rose-800 text-rose-400'
                : 'bg-stone-800/90 border-stone-700 text-stone-300 hover:text-white'
            }`}
            title="音效靜音開關"
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={onOpenHelp}
            className="p-2 bg-stone-800/90 hover:bg-stone-700 text-stone-300 rounded border border-stone-700 shadow cursor-pointer transition-colors"
            title="操作說明"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onToggleFullscreen}
            className="p-2 bg-stone-800/90 hover:bg-stone-700 text-stone-300 rounded border border-stone-700 shadow cursor-pointer transition-colors"
            title="全螢幕"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Weapons Switcher & Controls Guide */}
      <div className="ac-bottom flex items-end justify-between gap-4">
        {/* Controls Hint */}
        <div className="ac-hint bg-stone-950/80 backdrop-blur border border-stone-800 px-3 py-1.5 rounded text-[11px] text-stone-400 flex items-center gap-3">
          <span>
            <kbd className="bg-stone-800 text-stone-200 px-1 py-0.5 rounded text-[10px]">A/D</kbd> 移動
          </span>
          <span>
            <kbd className="bg-stone-800 text-stone-200 px-1 py-0.5 rounded text-[10px]">W/Space</kbd> 二段跳
          </span>
          <span>
            <kbd className="bg-stone-800 text-stone-200 px-1 py-0.5 rounded text-[10px]">S</kbd> 落下
          </span>
          <span>
            <kbd className="bg-stone-800 text-stone-200 px-1 py-0.5 rounded text-[10px]">Shift</kbd> 無敵衝刺
          </span>
          <span>
            <kbd className="bg-stone-800 text-stone-200 px-1 py-0.5 rounded text-[10px]">滑鼠左鍵</kbd> 360° 攻擊
          </span>
        </div>

        {/* Weapon Slots (1, 2) */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {weapons.map((w, idx) => {
            const isActive = idx === activeWeaponIdx;
            return (
              <button
                key={w.id + idx}
                onClick={() => onSwitchWeapon(idx)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-stone-900 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.4)] scale-105'
                    : 'bg-stone-950/90 border-stone-700/80 opacity-70 hover:opacity-100 hover:border-stone-500'
                }`}
              >
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-1.5">
                    <span className="font-pixel text-[9px] text-amber-400 bg-stone-800 px-1 rounded">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-bold text-stone-100 truncate max-w-[100px]">{w.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-stone-400 mt-0.5">
                    <span>⚔️ {w.damage} 傷</span>
                    <span className={`border px-1 rounded text-[9px] ${getRarityBadge(w.rarity)}`}>
                      {w.rarity.toUpperCase()}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
