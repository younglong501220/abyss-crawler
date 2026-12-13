import { isTouchDevice, mountVirtualPad } from './virtualPad';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from './game/engine';
import { GameScene, Weapon, FoodItem } from './types/game';
import { STARTER_WEAPON } from './game/weapons';
import { HUD } from './components/HUD';
import { FoodShopModal } from './components/FoodShopModal';
import { InventoryModal } from './components/InventoryModal';
import { GameOverModal } from './components/GameOverModal';
import { VictoryModal } from './components/VictoryModal';
import { HelpModal } from './components/HelpModal';
import { sound } from './utils/audio';
import { Swords, Utensils, HelpCircle, Trophy } from 'lucide-react';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // HUD and Player reactive state
  const [hp, setHp] = useState(100);
  const [maxHp, setMaxHp] = useState(100);
  const [gold, setGold] = useState(50);
  const [dashCharges, setDashCharges] = useState(2);
  const [maxDashCharges, setMaxDashCharges] = useState(2);
  const [dashRechargePct, setDashRechargePct] = useState(1);
  const [scene, setScene] = useState<GameScene>('TOWN');
  const [floor, setFloor] = useState(0);
  const [weapon, setWeapon] = useState<Weapon>(STARTER_WEAPON);
  const [weapons, setWeapons] = useState<Weapon[]>([STARTER_WEAPON]);
  const [activeWeaponIdx, setActiveWeaponIdx] = useState(0);
  const [combo, setCombo] = useState(0);
  const [comboTimer, setComboTimer] = useState(0);
  const [maxComboTimer, setMaxComboTimer] = useState(150);
  const [playerBurnTimer, setPlayerBurnTimer] = useState(0);
  const [playerFreezeTimer, setPlayerFreezeTimer] = useState(0);

  // Modals state
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isVictory, setIsVictory] = useState(false);
  const [deathSummary, setDeathSummary] = useState({ goldKept: 0, floor: 1, kills: 0 });

  // Audio state
  const [isMuted, setIsMuted] = useState(false);
  const [isBgmPlaying, setIsBgmPlaying] = useState(false);

  // Initialize Game Engine on mount
  useEffect(() => {
    if (!canvasRef.current) return;

    const engine = new GameEngine(canvasRef.current, {
      onStatsChange: (stats) => {
        setHp(stats.hp);
        setMaxHp(stats.maxHp);
        setGold(stats.gold);
        setDashCharges(stats.dashCharges);
        setMaxDashCharges(stats.maxDashCharges);
        setDashRechargePct(stats.dashRechargePct);
        setScene(stats.scene);
        setFloor(stats.floor);
        setWeapon(stats.weapon);
        setWeapons(stats.weapons);
        setActiveWeaponIdx(stats.activeWeaponIdx);
        setCombo(stats.combo);
        setComboTimer(stats.comboTimer);
        setMaxComboTimer(stats.maxComboTimer);
        setPlayerBurnTimer(stats.playerBurnTimer);
        setPlayerFreezeTimer(stats.playerFreezeTimer);
      },
      onOpenShop: () => {
        setIsShopOpen(true);
      },
      onPlayerDeath: (summary) => {
        setDeathSummary(summary);
        setIsGameOver(true);
      },
      onVictory: () => {
        setIsVictory(true);
      },
    });

    engineRef.current = engine;
    engine.touchMode = isTouchDevice();
    engine.start();

    // 手機虛擬搖桿：左邊移動（往上推＝跳），右邊攻擊（自動瞄準）、跳躍、衝刺、互動、換武器
    const unmountPad = mountVirtualPad({
      buttons: [
        { label: '衝刺', key: 'TouchDash', code: 'TouchDash', color: 'rgba(13,148,136,.6)' },
        { label: '跳躍', key: ' ', code: 'Space' },
        { label: '攻擊', sub: '自動瞄準', key: 'TouchAttack', code: 'TouchAttack', primary: true, color: 'rgba(185,28,28,.65)' },
        { label: '互動', key: 'e', code: 'KeyE', color: 'rgba(37,99,235,.6)' },
        { label: '換武器', key: 'q', code: 'KeyQ' },
      ],
      visibleWhen: () => !engine.getPaused(),
    });

    return () => {
      unmountPad();
      engine.stop();
      sound.stopBgm();
    };
  }, []);

  // Sync Pause with open modals
  useEffect(() => {
    const shouldPause = isShopOpen || isStatsOpen || isHelpOpen || isGameOver || isVictory;
    if (engineRef.current) {
      engineRef.current.setPaused(shouldPause);
    }
  }, [isShopOpen, isStatsOpen, isHelpOpen, isGameOver, isVictory]);

  // Handle buying and eating food
  const handleBuyFood = useCallback((food: FoodItem): boolean => {
    if (!engineRef.current) return false;
    return engineRef.current.applyFoodBuff(food);
  }, []);

  // Switch weapon handler
  const handleSwitchWeapon = useCallback((idx: number) => {
    if (engineRef.current) {
      engineRef.current.switchWeapon(idx);
    }
  }, []);

  // Audio handlers
  const handleToggleMute = useCallback(() => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  }, []);

  const handleToggleBgm = useCallback(() => {
    const playing = sound.toggleBgm();
    setIsBgmPlaying(playing);
  }, []);

  // Fullscreen handler
  const handleToggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  // Keyboard shortcut listener for ESC to close modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsShopOpen(false);
        setIsStatsOpen(false);
        setIsHelpOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col items-center justify-between font-sans">
      {/* Top Bar Navigation Contract */}
      <header className="w-full max-w-6xl px-4 py-3 flex items-center justify-between border-b border-stone-800/80">
        {/* Zone 1: Single text wordmark */}
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
          <h1 className="text-base font-extrabold tracking-wide text-amber-300 font-pixel">
            ABYSS CRAWLER · 深淵地牢
          </h1>
        </div>

        {/* Zone 2: Navigation Links */}
        <nav className="hidden sm:flex items-center gap-6 text-xs text-stone-300">
          <button
            onClick={() => {
              if (engineRef.current && scene !== 'TOWN') {
                engineRef.current.initTown();
              }
            }}
            className="hover:text-amber-300 transition-colors cursor-pointer"
          >
            綠洲小鎮營地
          </button>
          <button
            onClick={() => {
              if (engineRef.current) {
                engineRef.current.initDungeon(1);
              }
            }}
            className="hover:text-amber-300 transition-colors cursor-pointer"
          >
            挑戰深淵地牢
          </button>
          <button
            onClick={() => setIsShopOpen(true)}
            className="hover:text-amber-300 transition-colors cursor-pointer"
          >
            漢斯料理屋
          </button>
          <button
            onClick={() => setIsHelpOpen(true)}
            className="hover:text-amber-300 transition-colors cursor-pointer"
          >
            操作秘笈
          </button>
        </nav>

        {/* Zone 3: Primary Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (engineRef.current) {
                if (scene === 'TOWN') {
                  engineRef.current.initDungeon(1);
                } else {
                  engineRef.current.initTown();
                }
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-stone-950 text-xs font-bold rounded shadow cursor-pointer transition-all active:scale-95 whitespace-nowrap"
          >
            <Swords className="w-3.5 h-3.5" />
            <span>{scene === 'TOWN' ? '進入地牢' : '回小鎮'}</span>
          </button>
        </div>
      </header>

      {/* Main Game Stage */}
      <main className="w-full flex-1 flex flex-col items-center justify-center p-2 sm:p-4">
        <div
          ref={containerRef}
          data-lf="frame"
          className="relative w-full max-w-[1020px] aspect-[16/9] bg-stone-950 rounded-xl overflow-hidden border-4 border-stone-800 shadow-[0_0_50px_rgba(0,0,0,0.9)] flex items-center justify-center"
        >
          {/* Canvas for 2D Game Rendering */}
          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            className="w-full h-full object-contain pixelated cursor-crosshair block"
          />

          {/* Interactive HUD Overlay */}
          <HUD
            hp={hp}
            maxHp={maxHp}
            gold={gold}
            dashCharges={dashCharges}
            maxDashCharges={maxDashCharges}
            dashRechargePct={dashRechargePct}
            scene={scene}
            floor={floor}
            weapon={weapon}
            weapons={weapons}
            activeWeaponIdx={activeWeaponIdx}
            combo={combo}
            comboTimer={comboTimer}
            maxComboTimer={maxComboTimer}
            playerBurnTimer={playerBurnTimer}
            playerFreezeTimer={playerFreezeTimer}
            onSwitchWeapon={handleSwitchWeapon}
            onOpenShop={() => setIsShopOpen(true)}
            onOpenStats={() => setIsStatsOpen(true)}
            onOpenHelp={() => setIsHelpOpen(true)}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            isBgmPlaying={isBgmPlaying}
            onToggleBgm={handleToggleBgm}
            onToggleFullscreen={handleToggleFullscreen}
          />
        </div>
      </main>

      {/* Bottom Footer Information */}
      <footer className="w-full max-w-6xl px-4 py-2 text-center text-[11px] text-stone-500 flex flex-col sm:flex-row items-center justify-between border-t border-stone-900 gap-1">
        <div>
          <span>原創地牢動作 · 360° 滑鼠指向 · 二段跳與無敵衝刺 · 小鎮料理養成</span>
        </div>
        <div className="flex items-center gap-3">
          <span>金幣自動存檔</span>
          <span>·</span>
          <span>Web Audio 合成音效</span>
        </div>
      </footer>

      {/* Modals */}
      {isShopOpen && (
        <FoodShopModal
          gold={gold}
          mealsEaten={engineRef.current?.player.mealsEaten || {}}
          onBuyFood={handleBuyFood}
          onClose={() => setIsShopOpen(false)}
        />
      )}

      {isStatsOpen && (
        <InventoryModal
          playerStats={{
            maxHp,
            hp,
            baseAtk: engineRef.current?.player.baseAtk || 0,
            speed: engineRef.current?.player.speed || 5,
            defense: engineRef.current?.player.defense || 0,
            critRate: engineRef.current?.player.critRate || 0.08,
            critDmg: engineRef.current?.player.critDmg || 1.5,
            dashCooldown: engineRef.current?.player.dashCooldown || 60,
            gold,
            mealsEaten: engineRef.current?.player.mealsEaten || {},
          }}
          weapons={weapons}
          activeWeaponIdx={activeWeaponIdx}
          onSelectWeapon={handleSwitchWeapon}
          onClose={() => setIsStatsOpen(false)}
        />
      )}

      {isHelpOpen && <HelpModal onClose={() => setIsHelpOpen(false)} />}

      {isGameOver && (
        <GameOverModal
          summary={deathSummary}
          onReturnToTown={() => {
            setIsGameOver(false);
            if (engineRef.current) {
              engineRef.current.initTown();
            }
          }}
        />
      )}

      {isVictory && (
        <VictoryModal
          onReturnToTown={() => {
            setIsVictory(false);
            if (engineRef.current) {
              engineRef.current.initTown();
            }
          }}
        />
      )}
    </div>
  );
}
