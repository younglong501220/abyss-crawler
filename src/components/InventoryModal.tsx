import React from 'react';
import { PlayerStats, Weapon } from '../types/game';
import { FOOD_MENU } from '../game/food';
import { X, Shield, Swords, Heart, Zap, FastForward, Target, Award } from 'lucide-react';

interface InventoryModalProps {
  playerStats: {
    maxHp: number;
    hp: number;
    baseAtk: number;
    speed: number;
    defense: number;
    critRate: number;
    critDmg: number;
    dashCooldown: number;
    gold: number;
    mealsEaten: Record<string, number>;
  };
  weapons: Weapon[];
  activeWeaponIdx: number;
  onSelectWeapon: (idx: number) => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  playerStats,
  weapons,
  activeWeaponIdx,
  onSelectWeapon,
  onClose,
}) => {
  const currentWeapon = weapons[activeWeaponIdx];
  const totalAtk = (currentWeapon?.damage || 15) + playerStats.baseAtk;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in select-none">
      <div className="relative w-full max-w-xl bg-stone-900 border-2 border-stone-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 bg-stone-950 border-b border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-bold text-stone-100 font-pixel">冒險者屬性與裝備</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto max-h-[80vh]">
          {/* Equipped Weapons */}
          <div>
            <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-amber-400" />
              <span>當前配備武器 (點擊切換主副手)</span>
            </h3>

            <div className="grid grid-cols-2 gap-3">
              {weapons.map((w, idx) => {
                const isActive = idx === activeWeaponIdx;
                return (
                  <button
                    key={w.id + idx}
                    onClick={() => onSelectWeapon(idx)}
                    className={`p-3 rounded-lg border-2 text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-stone-800/90 border-amber-400 shadow-md ring-1 ring-amber-400/40'
                        : 'bg-stone-950/70 border-stone-800 hover:border-stone-700 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-sm text-stone-100">{w.name}</span>
                      <span className="font-pixel text-[9px] text-amber-400 bg-stone-900 px-1 py-0.5 rounded">
                        {idx === 0 ? '主武器' : '副武器'}
                      </span>
                    </div>
                    <div className="text-xs text-amber-300 font-mono">
                      ⚔️ 傷害: {w.damage} {playerStats.baseAtk > 0 && <span className="text-emerald-400">+{playerStats.baseAtk}</span>}
                    </div>
                    <p className="text-[11px] text-stone-400 mt-1 line-clamp-2">{w.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stats Overview */}
          <div>
            <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-sky-400" />
              <span>戰鬥屬性詳情</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="bg-stone-950/70 border border-stone-800 p-2.5 rounded-lg">
                <div className="flex items-center gap-1.5 text-red-400 text-xs">
                  <Heart className="w-3.5 h-3.5" />
                  <span>最大生命值</span>
                </div>
                <div className="text-base font-bold font-mono text-stone-100 mt-0.5">
                  {playerStats.maxHp}
                </div>
              </div>

              <div className="bg-stone-950/70 border border-stone-800 p-2.5 rounded-lg">
                <div className="flex items-center gap-1.5 text-amber-400 text-xs">
                  <Swords className="w-3.5 h-3.5" />
                  <span>總攻擊傷害</span>
                </div>
                <div className="text-base font-bold font-mono text-stone-100 mt-0.5">
                  {totalAtk}
                </div>
              </div>

              <div className="bg-stone-950/70 border border-stone-800 p-2.5 rounded-lg">
                <div className="flex items-center gap-1.5 text-sky-400 text-xs">
                  <FastForward className="w-3.5 h-3.5" />
                  <span>移動速度</span>
                </div>
                <div className="text-base font-bold font-mono text-stone-100 mt-0.5">
                  {playerStats.speed.toFixed(1)}
                </div>
              </div>

              <div className="bg-stone-950/70 border border-stone-800 p-2.5 rounded-lg">
                <div className="flex items-center gap-1.5 text-blue-400 text-xs">
                  <Zap className="w-3.5 h-3.5" />
                  <span>衝刺冷卻</span>
                </div>
                <div className="text-base font-bold font-mono text-stone-100 mt-0.5">
                  {(playerStats.dashCooldown / 60).toFixed(2)} 秒
                </div>
              </div>

              <div className="bg-stone-950/70 border border-stone-800 p-2.5 rounded-lg">
                <div className="flex items-center gap-1.5 text-yellow-400 text-xs">
                  <Target className="w-3.5 h-3.5" />
                  <span>暴擊率</span>
                </div>
                <div className="text-base font-bold font-mono text-stone-100 mt-0.5">
                  {(playerStats.critRate * 100).toFixed(0)}%
                </div>
              </div>

              <div className="bg-stone-950/70 border border-stone-800 p-2.5 rounded-lg">
                <div className="flex items-center gap-1.5 text-indigo-400 text-xs">
                  <Shield className="w-3.5 h-3.5" />
                  <span>防禦減傷</span>
                </div>
                <div className="text-base font-bold font-mono text-stone-100 mt-0.5">
                  {playerStats.defense} 點
                </div>
              </div>
            </div>
          </div>

          {/* Meals summary */}
          <div>
            <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">
              已享用的美食品嚐記錄
            </h3>
            <div className="flex flex-wrap gap-2">
              {FOOD_MENU.map((f) => {
                const count = playerStats.mealsEaten[f.id] || 0;
                if (count === 0) return null;
                return (
                  <div
                    key={f.id}
                    className="flex items-center gap-1.5 bg-stone-950 border border-stone-800 px-2.5 py-1 rounded text-xs text-stone-300"
                  >
                    <span>{f.emoji}</span>
                    <span>{f.name}</span>
                    <span className="font-mono text-amber-400 font-bold">x{count}</span>
                  </div>
                );
              })}
              {Object.keys(playerStats.mealsEaten).length === 0 && (
                <div className="text-xs text-stone-500 italic">
                  尚未享用過任何料理。回城鎮找漢斯大廚點餐吧！
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-stone-950 border-t border-stone-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded font-semibold text-xs cursor-pointer transition-colors"
          >
            關閉
          </button>
        </div>
      </div>
    </div>
  );
};
