import React from 'react';
import { Skull, Coins, Sword, ArrowRight } from 'lucide-react';

interface GameOverModalProps {
  summary: {
    goldKept: number;
    floor: number;
    kills: number;
  };
  onReturnToTown: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ summary, onReturnToTown }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in select-none">
      <div className="relative w-full max-w-md bg-stone-900 border-2 border-red-700/80 rounded-xl shadow-[0_0_30px_rgba(220,38,38,0.4)] overflow-hidden text-center p-6">
        <div className="w-14 h-14 bg-red-950/80 border-2 border-red-600 rounded-full flex items-center justify-center mx-auto mb-4 text-red-400">
          <Skull className="w-8 h-8" />
        </div>

        <h2 className="text-xl font-black text-red-500 font-pixel tracking-wide mb-1">
          冒險者倒下了！
        </h2>
        <p className="text-xs text-stone-300 mb-6 leading-relaxed">
          你在深淵中力竭昏迷，但身上搜刮到的所有金幣已被冒險公會安全運回小鎮！
        </p>

        {/* Run stats */}
        <div className="grid grid-cols-3 gap-2 bg-stone-950/80 border border-stone-800 p-3 rounded-lg mb-6">
          <div>
            <div className="text-[10px] text-stone-400 flex items-center justify-center gap-1">
              <Coins className="w-3 h-3 text-amber-400" /> 保留金幣
            </div>
            <div className="text-base font-bold text-amber-300 font-mono mt-1">
              {summary.goldKept} 🪙
            </div>
          </div>

          <div>
            <div className="text-[10px] text-stone-400 flex items-center justify-center gap-1">
              <Sword className="w-3 h-3 text-red-400" /> 擊殺怪物
            </div>
            <div className="text-base font-bold text-stone-200 font-mono mt-1">
              {summary.kills}
            </div>
          </div>

          <div>
            <div className="text-[10px] text-stone-400">抵達層數</div>
            <div className="text-base font-bold text-purple-400 font-mono mt-1">
              B{summary.floor}F
            </div>
          </div>
        </div>

        <p className="text-xs text-amber-300/90 mb-5">
          🍖 回到小鎮找漢斯大廚享用美味佳餚，獲得永久屬性強化後再戰！
        </p>

        <button
          onClick={onReturnToTown}
          className="w-full py-3 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-stone-950 font-bold text-sm rounded-lg shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          <span>返回小鎮營地</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
