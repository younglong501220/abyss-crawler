import React from 'react';
import { X, Gamepad2, MousePointer, ShieldAlert, Sparkles } from 'lucide-react';

interface HelpModalProps {
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in select-none">
      <div className="relative w-full max-w-lg bg-stone-900 border-2 border-stone-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 bg-stone-950 border-b border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-amber-400" />
            <h2 className="text-sm font-bold text-stone-100 font-pixel">操作指南與核心機制</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto max-h-[75vh] text-xs">
          {/* Controls table */}
          <div>
            <h3 className="font-bold text-amber-300 mb-2 flex items-center gap-1.5 text-sm">
              <Gamepad2 className="w-4 h-4" />
              <span>鍵盤與滑鼠操作對應</span>
            </h3>

            <div className="space-y-2 bg-stone-950/70 border border-stone-800 p-3 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-stone-300">水平移動</span>
                <span className="font-mono bg-stone-800 text-stone-100 px-2 py-0.5 rounded">A / D 或 左右方向鍵</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-300">跳躍 / 二段跳</span>
                <span className="font-mono bg-stone-800 text-stone-100 px-2 py-0.5 rounded">W / 空白鍵 / 上方向鍵</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-300">穿過單向木質平台</span>
                <span className="font-mono bg-stone-800 text-stone-100 px-2 py-0.5 rounded">S 或 下方向鍵</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-300">無敵衝刺 (Dash)</span>
                <span className="font-mono bg-stone-800 text-sky-300 px-2 py-0.5 rounded">Shift 或 滑鼠右鍵</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-300">360° 武器瞄準</span>
                <span className="font-mono bg-stone-800 text-stone-100 px-2 py-0.5 rounded">滑鼠游標指針</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-300">揮砍 / 射擊</span>
                <span className="font-mono bg-stone-800 text-stone-100 px-2 py-0.5 rounded">滑鼠左鍵 (長按連發)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-300">切換武器槽位</span>
                <span className="font-mono bg-stone-800 text-stone-100 px-2 py-0.5 rounded">1 / 2 或 Q 鍵</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-300">互動 (對話/開箱/傳送門)</span>
                <span className="font-mono bg-stone-800 text-amber-300 px-2 py-0.5 rounded">E 鍵</span>
              </div>
            </div>
          </div>

          {/* Gameplay tips */}
          <div className="bg-amber-950/30 border border-amber-600/40 p-3 rounded-lg space-y-1.5 text-stone-300">
            <div className="font-bold text-amber-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>《Dungreed》靈魂玩法小秘訣</span>
            </div>
            <p>• <strong>無敵衝刺</strong>：衝刺期間具有短暫無敵幀（i-frames），可直接穿過敵人和彈幕！</p>
            <p>• <strong>料理屋永久強化</strong>：深淵中獲得的金幣死亡不會遺失。回到小鎮找漢斯大廚享用牛排、拉麵、咖啡，能永久強化生命、攻擊力與跑速！</p>
            <p>• <strong>寶箱與更換武器</strong>：地牢與小鎮的寶箱能開出各種強力的近戰與遠程武器，靈活切換主副武器克敵制勝。</p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-stone-950 border-t border-stone-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold rounded text-xs cursor-pointer transition-colors"
          >
            知道了，開始冒險！
          </button>
        </div>
      </div>
    </div>
  );
};
