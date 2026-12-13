import React from 'react';
import { FoodItem } from '../types/game';
import { FOOD_MENU } from '../game/food';
import { X, Sparkles, Utensils } from 'lucide-react';
import tavernChefArt from '../assets/images/tavern_chef_art_1791474363796.webp';

interface FoodShopModalProps {
  gold: number;
  mealsEaten: Record<string, number>;
  onBuyFood: (food: FoodItem) => boolean;
  onClose: () => void;
}

export const FoodShopModal: React.FC<FoodShopModalProps> = ({
  gold,
  mealsEaten,
  onBuyFood,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in select-none">
      <div className="relative w-full max-w-2xl bg-stone-900 border-2 border-amber-600/80 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header Tavern Banner */}
        <div className="relative h-36 w-full overflow-hidden shrink-0 border-b-2 border-amber-600/60 bg-stone-950">
          <img
            src={tavernChefArt}
            alt="漢斯的綠洲料理屋"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-900 via-stone-900/40 to-transparent" />

          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-stone-900/80 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-700 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Title & Slogan */}
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-amber-600/80 rounded text-amber-100">
                  <Utensils className="w-4 h-4" />
                </span>
                <h2 className="text-xl font-extrabold text-amber-200 tracking-wide font-pixel text-shadow">
                  綠洲料理屋 · 漢斯大廚
                </h2>
              </div>
              <p className="text-xs text-stone-300 mt-1">
                「在深淵冒險前先填飽肚子！每一道佳餚都能為勇者帶來永久能力強化！」
              </p>
            </div>

            {/* Current Gold in Shop */}
            <div className="flex items-center gap-1.5 bg-stone-950/90 border border-amber-500 px-3 py-1.5 rounded-lg text-amber-300 font-bold text-sm">
              <span>🪙 金幣:</span>
              <span className="font-mono text-base">{gold}</span>
            </div>
          </div>
        </div>

        {/* Menu Items List */}
        <div className="p-4 overflow-y-auto space-y-2.5 divide-y divide-stone-800/60">
          {FOOD_MENU.map((food) => {
            const count = mealsEaten[food.id] || 0;
            const canAfford = gold >= food.cost;

            return (
              <div
                key={food.id}
                className="pt-2.5 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-950/40 p-3 rounded-lg border border-stone-800/80 hover:border-amber-700/50 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <span className="text-3xl p-2 bg-stone-900 border border-stone-800 rounded-lg shrink-0">
                    {food.emoji}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-stone-100 text-sm">{food.name}</h3>
                      {count > 0 && (
                        <span className="text-[10px] bg-stone-800 text-amber-400 px-1.5 py-0.5 rounded font-mono">
                          已享用 {count} 份
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-400 mt-0.5">{food.desc}</p>
                    <div className="flex items-center gap-1 mt-1 text-xs font-semibold text-emerald-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{food.buffDesc}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end sm:justify-start gap-3 shrink-0">
                  <div className="text-right">
                    <span className="text-amber-300 font-bold font-mono text-sm">
                      {food.cost} 🪙
                    </span>
                  </div>

                  <button
                    disabled={!canAfford}
                    onClick={() => onBuyFood(food)}
                    className={`px-4 py-2 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                      canAfford
                        ? 'bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-stone-950 shadow-md hover:scale-105 active:scale-95'
                        : 'bg-stone-800 text-stone-500 cursor-not-allowed border border-stone-700'
                    }`}
                  >
                    {canAfford ? '點餐享用' : '金幣不足'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal Footer */}
        <div className="p-3 bg-stone-950/90 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400">
          <span>💡 提示：即使在地牢陣亡，金幣也會全數保留帶回料理屋！</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded font-semibold cursor-pointer transition-colors"
          >
            關閉選單 (ESC)
          </button>
        </div>
      </div>
    </div>
  );
};
