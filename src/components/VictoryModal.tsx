import React from 'react';
import { Trophy, Sparkles, ArrowRight } from 'lucide-react';

interface VictoryModalProps {
  onReturnToTown: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({ onReturnToTown }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in select-none">
      <div className="relative w-full max-w-md bg-stone-900 border-2 border-amber-500 rounded-xl shadow-[0_0_35px_rgba(245,158,11,0.5)] overflow-hidden text-center p-6">
        <div className="w-16 h-16 bg-amber-950/80 border-2 border-amber-400 rounded-full flex items-center justify-center mx-auto mb-4 text-amber-400">
          <Trophy className="w-9 h-9" />
        </div>

        <h2 className="text-xl font-black text-amber-300 font-pixel tracking-wide mb-1">
          深淵征服！魔王討伐！
        </h2>
        <p className="text-xs text-stone-300 mb-6 leading-relaxed">
          你成功擊敗了深淵統治者【骸骨魔王·貝利亞】！綠洲小鎮的居民們將永遠傳頌你的英名！
        </p>

        <div className="bg-stone-950/80 border border-amber-500/50 p-4 rounded-lg mb-6 text-left space-y-2">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
            <Sparkles className="w-4 h-4" />
            <span>通關獎勵發放</span>
          </div>
          <p className="text-xs text-stone-300">
            • 地上已掉落傳說神聖寶劍與海量黃金！<br />
            • 綠洲料理屋解鎖全菜單終極盛宴！
          </p>
        </div>

        <button
          onClick={onReturnToTown}
          className="w-full py-3 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-stone-950 font-bold text-sm rounded-lg shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          <span>凱旋返回綠洲小鎮</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
