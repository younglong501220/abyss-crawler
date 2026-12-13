import { Enemy, Platform, Particle, FloatingText, Pickup, Chest, TrainingDummy, Portal, GhostTrail, GameScene, Weapon, StatusEffectType } from '../types/game';
import { STARTER_WEAPON, ALL_WEAPONS, getRandomWeaponDrop } from './weapons';
import { sound } from '../utils/audio';

export interface GameEngineCallbacks {
  onStatsChange?: (stats: {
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
    bossHp?: number;
    bossMaxHp?: number;
    bossName?: string;
    combo: number;
    comboTimer: number;
    maxComboTimer: number;
    playerBurnTimer: number;
    playerFreezeTimer: number;
  }) => void;
  onOpenShop?: () => void;
  onPlayerDeath?: (summary: { goldKept: number; floor: number; kills: number }) => void;
  onVictory?: () => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameEngineCallbacks;

  // Scene state
  public scene: GameScene = 'TOWN';
  public floor: number = 1;
  private isPaused: boolean = false;
  /** 手機觸控模式：沒有滑鼠時，用移動方向與自動瞄準取代滑鼠 */
  public touchMode = false;
  /** 場景左右邊界：角色（含衝刺）不能超出，避免掉出地圖 */
  private worldMinX = 0;
  private worldMaxX = 1400;
  /** 最近一次站在地面的位置，萬一掉出地圖就送回這裡 */
  private lastSafeX = 240;
  private lastSafeY = 400;
  private isRunning: boolean = false;
  private animFrameId: number = 0;

  // Combo system
  public combo: number = 0;
  public comboTimer: number = 0;
  public readonly maxComboTimer: number = 150; // ~2.5 seconds window at 60fps

  // Camera & screen effects
  private camera = { x: 0, y: 0 };
  private screenShake: number = 0;
  private hitStopFrames: number = 0;

  // Input states
  private keys: Record<string, boolean> = {};
  private mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false };

  // Player properties
  public player = {
    x: 200,
    y: 350,
    w: 26,
    h: 38,
    vx: 0,
    vy: 0,
    facingLeft: false,
    
    // Stats
    maxHp: 100,
    hp: 100,
    baseAtk: 0, // additional ATK from food
    speed: 5.0,
    defense: 0,
    critRate: 0.08,
    critDmg: 1.5,
    gold: 50, // starter coins for first meal

    // Status Effects on Player
    burnTimer: 0,
    freezeTimer: 0,
    freezeSlowFactor: 0.55,

    // Platforming & Jumps
    jumpPower: -12.0,
    jumpsLeft: 2,
    maxJumps: 2,
    onGround: false,
    jumpKeyHandled: false,
    dropThroughTimer: 0,

    // Dash
    dashCharges: 2,
    maxDashCharges: 2,
    dashCooldown: 60, // frames to recharge 1 charge
    dashTimer: 0,
    isDashing: false,
    dashDuration: 12,
    dashDirX: 1,
    dashDirY: 0,
    dashKeyHandled: false,

    // Combat & Weapons
    weapons: [STARTER_WEAPON, ALL_WEAPONS[2]] as Weapon[], // Starter sword + Frost Staff / Hellfire blade
    activeWeaponIdx: 0,
    attackTimer: 0,
    weaponAngle: 0,
    slashVisualAngle: 0,
    slashVisualTimer: 0,

    // Meta stats
    totalKills: 0,
    highestFloor: 1,
    mealsEaten: {} as Record<string, number>,
  };

  // World entities
  private platforms: Platform[] = [];
  private enemies: Enemy[] = [];
  private particles: Particle[] = [];
  private ghostTrails: GhostTrail[] = [];
  private floatingTexts: FloatingText[] = [];
  private pickups: Pickup[] = [];
  private chests: Chest[] = [];
  private portals: Portal[] = [];
  private dummy: TrainingDummy | null = null;

  // Boss state
  private bossEntity: Enemy | null = null;

  // Run statistics
  private runKills: number = 0;
  private runCoinsGained: number = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: GameEngineCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.callbacks = callbacks;

    this.setupInputs();
    this.loadProgress();
    this.initTown();
  }

  // Persistent storage of town upgrades & gold
  public saveProgress() {
    try {
      const data = {
        maxHp: this.player.maxHp,
        baseAtk: this.player.baseAtk,
        speed: this.player.speed,
        defense: this.player.defense,
        critRate: this.player.critRate,
        critDmg: this.player.critDmg,
        dashCooldown: this.player.dashCooldown,
        gold: this.player.gold,
        mealsEaten: this.player.mealsEaten,
        weapons: this.player.weapons,
        activeWeaponIdx: this.player.activeWeaponIdx,
      };
      localStorage.setItem('abyss_crawler_save_v1', JSON.stringify(data));
    } catch {
      // storage unavailable
    }
  }

  private loadProgress() {
    try {
      const saved = (localStorage.getItem('abyss_crawler_save_v1') ?? localStorage.getItem('dungreed_save_v1'));
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.maxHp) this.player.maxHp = parsed.maxHp;
        if (parsed.baseAtk) this.player.baseAtk = parsed.baseAtk;
        if (parsed.speed) this.player.speed = parsed.speed;
        if (parsed.defense) this.player.defense = parsed.defense;
        if (parsed.critRate) this.player.critRate = parsed.critRate;
        if (parsed.critDmg) this.player.critDmg = parsed.critDmg;
        if (parsed.dashCooldown) this.player.dashCooldown = parsed.dashCooldown;
        if (typeof parsed.gold === 'number') this.player.gold = parsed.gold;
        if (parsed.mealsEaten) this.player.mealsEaten = parsed.mealsEaten;
        if (parsed.weapons && Array.isArray(parsed.weapons) && parsed.weapons.length > 0) {
          this.player.weapons = parsed.weapons;
        }
        this.player.hp = this.player.maxHp;
      }
    } catch {
      // ignore
    }
  }

  public applyFoodBuff(item: {
    id: string;
    name: string;
    cost: number;
    maxHp?: number;
    atk?: number;
    speed?: number;
    dashCooldownPct?: number;
    critRate?: number;
    critDmg?: number;
    defense?: number;
  }): boolean {
    if (this.player.gold < item.cost) {
      return false;
    }

    this.player.gold -= item.cost;
    this.player.mealsEaten[item.id] = (this.player.mealsEaten[item.id] || 0) + 1;

    if (item.maxHp) {
      this.player.maxHp += item.maxHp;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + item.maxHp);
    }
    if (item.atk) {
      this.player.baseAtk += item.atk;
    }
    if (item.speed) {
      this.player.speed += item.speed;
    }
    if (item.dashCooldownPct) {
      this.player.dashCooldown = Math.max(30, Math.floor(this.player.dashCooldown * (1 - item.dashCooldownPct)));
    }
    if (item.critRate) {
      this.player.critRate = Math.min(0.75, this.player.critRate + item.critRate);
    }
    if (item.critDmg) {
      this.player.critDmg += item.critDmg;
    }
    if (item.defense) {
      this.player.defense += item.defense;
    }

    this.createFloatingText(`吃到美味的 ${item.name}!`, this.player.x, this.player.y - 30, '#10b981');
    sound.playSfx('eat');
    this.saveProgress();
    this.notifyStats();
    return true;
  }

  public switchWeapon(index?: number) {
    if (this.player.weapons.length <= 1) return;
    if (typeof index === 'number') {
      if (index >= 0 && index < this.player.weapons.length) {
        this.player.activeWeaponIdx = index;
      }
    } else {
      this.player.activeWeaponIdx = (this.player.activeWeaponIdx + 1) % this.player.weapons.length;
    }
    sound.playSfx('slash');
    const w = this.getActiveWeapon();
    this.createFloatingText(`裝備: ${w.name}`, this.player.x, this.player.y - 25, w.color);
    this.notifyStats();
  }

  public getActiveWeapon(): Weapon {
    return this.player.weapons[this.player.activeWeaponIdx] || STARTER_WEAPON;
  }

  private setupInputs() {
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      this.keys[key] = true;
      if (e.key === ' ' || e.key === 'Spacebar') this.keys['space'] = true;

      // Quick weapon switches
      if (e.key === '1') this.switchWeapon(0);
      if (e.key === '2') this.switchWeapon(1);
      if (key === 'q') this.switchWeapon();
      // 手機攻擊鍵（按住連續攻擊）與衝刺鍵
      if (key === 'touchattack') this.mouse.down = true;
      if (key === 'touchdash') this.triggerDash();

      // Interact
      if (key === 'e') {
        this.handleInteract();
      }
    });

    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();
      this.keys[key] = false;
      if (e.key === ' ' || e.key === 'Spacebar') this.keys['space'] = false;
      if (key === 'touchattack') this.mouse.down = false;
      if (key === 'w' || key === 'space' || key === 'arrowup') {
        this.player.jumpKeyHandled = false;
      }
      if (key === 'shift') {
        this.player.dashKeyHandled = false;
      }
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      this.mouse.x = (e.clientX - rect.left) * scaleX;
      this.mouse.y = (e.clientY - rect.top) * scaleY;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouse.down = true;
      } else if (e.button === 2) {
        // Right click dash!
        e.preventDefault();
        this.triggerDash();
      }
    });

    this.canvas.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
  }

  // --- Map Initialization ---

  public initTown() {
    this.isPaused = false;
    this.scene = 'TOWN';
    this.floor = 0;
    this.player.x = 240;
    this.player.y = 380;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.hp = this.player.maxHp;
    this.player.dashCharges = this.player.maxDashCharges;
    this.runKills = 0;
    this.runCoinsGained = 0;
    this.bossEntity = null;

    this.worldMinX = 0;
    this.worldMaxX = 1400;
    this.platforms = [
      // Ground
      { x: 0, y: 470, w: 1400, h: 100, type: 'ground' },
      // Tavern second floor & roof platforms
      { x: 380, y: 380, w: 220, h: 16, type: 'platform' },
      { x: 420, y: 290, w: 140, h: 16, type: 'platform' },
      // Training dummy ground
      { x: 750, y: 410, w: 140, h: 16, type: 'platform' },
    ];

    this.enemies = [];
    this.pickups = [];
    this.particles = [];
    this.ghostTrails = [];
    this.floatingTexts = [];

    this.combo = 0;
    this.comboTimer = 0;
    this.player.burnTimer = 0;
    this.player.freezeTimer = 0;

    // Training Dummy (can also test Burn and Freeze effects)
    this.dummy = {
      x: 800,
      y: 410,
      w: 28,
      h: 46,
      hitTimer: 0,
      totalDamage: 0,
      dps: 0,
      burnTimer: 0,
      freezeTimer: 0,
    };

    // Chests with elemental weapons in town for quick testing!
    this.chests = [
      {
        id: 1,
        x: 680,
        y: 432,
        w: 38,
        h: 28,
        opened: false,
        weaponDrop: ALL_WEAPONS.find(w => w.id === 'hellfire_blade') || getRandomWeaponDrop(2),
      },
      {
        id: 2,
        x: 600,
        y: 432,
        w: 38,
        h: 28,
        opened: false,
        weaponDrop: ALL_WEAPONS.find(w => w.id === 'frost_staff') || getRandomWeaponDrop(1),
      },
    ];

    // Dungeon Portal
    this.portals = [
      {
        x: 1200,
        y: 370,
        w: 64,
        h: 100,
        target: 'DUNGEON',
        label: '進入深淵地牢 (按 E)',
      },
    ];

    this.saveProgress();
    this.notifyStats();
  }

  public initDungeon(floor = 1) {
    this.scene = 'DUNGEON';
    this.floor = floor;
    if (floor > this.player.highestFloor) {
      this.player.highestFloor = floor;
    }
    this.player.x = 120;
    this.player.y = 400;
    this.player.vx = 0;
    this.player.vy = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.player.burnTimer = 0;
    this.player.freezeTimer = 0;
    this.dummy = null;
    this.particles = [];
    this.ghostTrails = [];
    this.pickups = [];
    this.floatingTexts = [];

    if (floor === 3) {
      // Boss Floor: Abyssal Throne!
      this.initBossFloor();
      return;
    }

    // Floor 1 or 2 Procedural-styled room
    const isFloor2 = floor === 2;
    this.worldMinX = 24;
    this.worldMaxX = 1780;
    this.platforms = [
      { x: 0, y: 490, w: 1800, h: 120, type: 'ground' },
      { x: 0, y: 0, w: 24, h: 600, type: 'wall' },
      { x: 1780, y: 0, w: 24, h: 600, type: 'wall' },
      // Platforms layout
      { x: 220, y: 390, w: 160, h: 16, type: 'platform' },
      { x: 440, y: 300, w: 180, h: 16, type: 'platform' },
      { x: 700, y: 390, w: 150, h: 16, type: 'platform' },
      { x: 920, y: 280, w: 190, h: 16, type: 'platform' },
      { x: 1180, y: 370, w: 160, h: 16, type: 'platform' },
      { x: 1400, y: 260, w: 180, h: 16, type: 'platform' },
    ];

    // Spawns
    this.enemies = [];
    const count = 5 + floor * 3;
    for (let i = 0; i < count; i++) {
      const ex = 360 + (i / count) * 1200 + (Math.random() * 80 - 40);
      let type: 'slime' | 'bat' | 'skeleton' | 'fire_skull' | 'goblin';

      if (!isFloor2) {
        const r = Math.random();
        type = r < 0.4 ? 'slime' : r < 0.75 ? 'bat' : 'skeleton';
      } else {
        const r = Math.random();
        type = r < 0.35 ? 'fire_skull' : r < 0.7 ? 'goblin' : 'slime';
      }

      this.spawnEnemy(type, ex, floor);
    }

    // Treasure chest in dungeon
    this.chests = [
      {
        id: floor * 10,
        x: 980,
        y: 252,
        w: 38,
        h: 28,
        opened: false,
        weaponDrop: getRandomWeaponDrop(floor),
      },
    ];

    // Exit portal to next floor
    this.portals = [
      {
        x: 1660,
        y: 390,
        w: 60,
        h: 100,
        target: 'NEXT_FLOOR',
        label: `通往 ${floor + 1}F (按 E)`,
      },
    ];

    sound.playSfx('dash');
    this.notifyStats();
  }

  private initBossFloor() {
    this.worldMinX = 24;
    this.worldMaxX = 1580;
    this.platforms = [
      { x: 0, y: 490, w: 1600, h: 120, type: 'ground' },
      { x: 0, y: 0, w: 24, h: 600, type: 'wall' },
      { x: 1580, y: 0, w: 24, h: 600, type: 'wall' },
      // Elevated battle platforms
      { x: 260, y: 360, w: 180, h: 16, type: 'platform' },
      { x: 1160, y: 360, w: 180, h: 16, type: 'platform' },
      { x: 650, y: 280, w: 300, h: 16, type: 'platform' },
    ];

    this.enemies = [];
    this.chests = [];
    this.portals = [];

    // Boss: 骸骨魔王·貝利亞 (Demon Lord Belial)
    const boss: Enemy = {
      id: 999,
      type: 'boss_belial',
      name: '骸骨魔王·貝利亞',
      x: 1100,
      y: 240,
      w: 70,
      h: 90,
      vx: 0,
      vy: 0,
      hp: 650,
      maxHp: 650,
      damage: 18,
      speed: 2.2,
      dir: -1,
      shootTimer: 0,
      shootCooldown: 90,
      color: '#dc2626',
      isBoss: true,
      bossPhase: 1,
      bossAttackTimer: 0,
    };

    this.enemies.push(boss);
    this.bossEntity = boss;

    sound.playSfx('boss_roar');
    this.createFloatingText('⚠️ 警告：領主 骸骨魔王·貝利亞 現身！', 800, 150, '#ef4444');
    this.notifyStats();
  }

  private spawnEnemy(type: 'slime' | 'bat' | 'skeleton' | 'fire_skull' | 'goblin', x: number, floor: number) {
    const isAir = type === 'bat' || type === 'fire_skull';
    const hpScale = 1 + (floor - 1) * 0.6;
    let hp = 30 * hpScale;
    let w = 28;
    let h = 28;
    let color = '#22c55e';
    let name = '史萊姆';

    if (type === 'bat') {
      name = '洞窟蝙蝠';
      color = '#a855f7';
      w = 26;
      h = 22;
      hp = 22 * hpScale;
    } else if (type === 'skeleton') {
      name = '骷髏弓手';
      color = '#cbd5e1';
      w = 28;
      h = 36;
      hp = 38 * hpScale;
    } else if (type === 'fire_skull') {
      name = '地獄烈火顱';
      color = '#f97316';
      w = 28;
      h = 28;
      hp = 32 * hpScale;
    } else if (type === 'goblin') {
      name = '哥布林狂戰士';
      color = '#84cc16';
      w = 30;
      h = 36;
      hp = 48 * hpScale;
    }

    this.enemies.push({
      id: Math.random(),
      type,
      name,
      x,
      y: isAir ? 220 + Math.random() * 120 : 440,
      w,
      h,
      vx: 0,
      vy: 0,
      hp: Math.round(hp),
      maxHp: Math.round(hp),
      damage: 10 + floor * 3,
      speed: type === 'goblin' ? 3.0 : 1.8,
      dir: Math.random() < 0.5 ? 1 : -1,
      shootTimer: Math.random() * 60,
      shootCooldown: type === 'skeleton' ? 100 : 80,
      color,
    });
  }

  // --- Interaction ---
  public handleInteract() {
    if (this.scene === 'TOWN') {
      // Check distance to Chef Hans (Tavern is around x: 480)
      if (Math.abs(this.player.x - 490) < 110) {
        if (this.callbacks.onOpenShop) {
          this.callbacks.onOpenShop();
        }
        return;
      }
    }

    // Check Chests
    for (const chest of this.chests) {
      if (!chest.opened) {
        const dist = Math.hypot(
          this.player.x + this.player.w / 2 - (chest.x + chest.w / 2),
          this.player.y + this.player.h / 2 - (chest.y + chest.h / 2)
        );
        if (dist < 60) {
          this.openChest(chest);
          return;
        }
      }
    }

    // Check Portals
    for (const portal of this.portals) {
      const dist = Math.hypot(
        this.player.x + this.player.w / 2 - (portal.x + portal.w / 2),
        this.player.y + this.player.h / 2 - (portal.y + portal.h / 2)
      );
      if (dist < 80) {
        if (portal.target === 'DUNGEON') {
          this.initDungeon(1);
        } else if (portal.target === 'NEXT_FLOOR') {
          this.initDungeon(this.floor + 1);
        } else if (portal.target === 'TOWN') {
          this.initTown();
        }
        return;
      }
    }
  }

  private openChest(chest: Chest) {
    chest.opened = true;
    sound.playSfx('chest');
    this.screenShake = 4;

    // Drop coins
    const coins = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < coins; i++) {
      this.pickups.push({
        id: Math.random(),
        type: 'coin',
        x: chest.x + chest.w / 2,
        y: chest.y,
        vx: (Math.random() - 0.5) * 6,
        vy: -Math.random() * 6 - 2,
        value: 5 + Math.floor(Math.random() * 5),
      });
    }

    // Drop weapon or food item
    if (chest.weaponDrop) {
      const drop = chest.weaponDrop;
      this.pickups.push({
        id: Math.random(),
        type: 'weapon',
        x: chest.x + chest.w / 2,
        y: chest.y - 10,
        vx: 0,
        vy: -4,
        value: 0,
        weaponData: drop,
        label: drop.name,
      });
      this.createFloatingText(`發現: ${drop.name}!`, chest.x, chest.y - 20, drop.color);
    }
  }

  private triggerDash() {
    if (this.player.dashCharges <= 0 || this.player.isDashing) return;

    this.player.dashCharges--;
    this.player.isDashing = true;
    this.player.dashDuration = 12;

    // Determine dash direction
    let dx = 0;
    let dy = 0;
    if (this.keys['a'] || this.keys['arrowleft']) dx -= 1;
    if (this.keys['d'] || this.keys['arrowright']) dx += 1;
    if (this.keys['w'] || this.keys['arrowup']) dy -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) dy += 1;

    if (dx === 0 && dy === 0) {
      // Dash towards mouse angle
      const angle = this.player.weaponAngle;
      dx = Math.cos(angle);
      dy = Math.sin(angle);
    } else {
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
    }

    this.player.dashDirX = dx;
    this.player.dashDirY = dy;

    sound.playSfx('dash');
    this.screenShake = 3;

    // Dash burst particles
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: this.player.x + this.player.w / 2,
        y: this.player.y + this.player.h / 2,
        vx: -dx * (Math.random() * 5 + 3) + (Math.random() - 0.5) * 2,
        vy: -dy * (Math.random() * 5 + 3) + (Math.random() - 0.5) * 2,
        size: Math.random() * 4 + 2,
        color: '#38bdf8',
        life: 16,
        maxLife: 16,
      });
    }

    this.notifyStats();
  }

  // --- Update Loop ---
  private update() {
    if (this.isPaused) return;

    if (this.hitStopFrames > 0) {
      this.hitStopFrames--;
      return;
    }

    // Combo timer decay
    if (this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.notifyStats();
      }
    }

    // Player Burn status effect update
    if (this.player.burnTimer > 0) {
      this.player.burnTimer--;
      // Tick 4 damage every 30 frames (0.5s)
      if (this.player.burnTimer % 30 === 0) {
        this.damagePlayer(4);
        this.createFloatingText('🔥 -4', this.player.x + this.player.w / 2, this.player.y - 12, '#f97316');
        sound.playSfx('burn');
      }
      if (Math.random() < 0.4) {
        this.particles.push({
          x: this.player.x + Math.random() * this.player.w,
          y: this.player.y + this.player.h - 4,
          vx: (Math.random() - 0.5) * 1.5,
          vy: -Math.random() * 3 - 1,
          size: Math.random() * 3 + 2,
          color: Math.random() < 0.5 ? '#f97316' : '#ef4444',
          life: 14,
          maxLife: 14,
        });
      }
    }

    // Player Freeze status effect update
    if (this.player.freezeTimer > 0) {
      this.player.freezeTimer--;
      if (Math.random() < 0.35) {
        this.particles.push({
          x: this.player.x + Math.random() * this.player.w,
          y: this.player.y + Math.random() * this.player.h,
          vx: (Math.random() - 0.5) * 1.2,
          vy: (Math.random() - 0.5) * 1.2,
          size: Math.random() * 2 + 1,
          color: '#38bdf8',
          life: 14,
          maxLife: 14,
        });
      }
    }

    // Training Dummy Burn and Freeze update
    if (this.dummy) {
      if (this.dummy.burnTimer && this.dummy.burnTimer > 0) {
        this.dummy.burnTimer--;
        if (this.dummy.burnTimer % 30 === 0) {
          this.dummy.totalDamage += 5;
          this.createFloatingText('🔥 5', this.dummy.x + 14, this.dummy.y - 15, '#f97316');
          sound.playSfx('burn');
        }
        if (Math.random() < 0.4) {
          this.particles.push({
            x: this.dummy.x + Math.random() * this.dummy.w,
            y: this.dummy.y - Math.random() * this.dummy.h,
            vx: (Math.random() - 0.5) * 1.5,
            vy: -Math.random() * 3 - 1,
            size: Math.random() * 3 + 2,
            color: '#f97316',
            life: 16,
            maxLife: 16,
          });
        }
      }
      if (this.dummy.freezeTimer && this.dummy.freezeTimer > 0) {
        this.dummy.freezeTimer--;
        if (Math.random() < 0.3) {
          this.particles.push({
            x: this.dummy.x + Math.random() * this.dummy.w,
            y: this.dummy.y - Math.random() * this.dummy.h,
            vx: (Math.random() - 0.5) * 1.2,
            vy: (Math.random() - 0.5) * 1.2,
            size: 2,
            color: '#38bdf8',
            life: 14,
            maxLife: 14,
          });
        }
      }
    }

    // 1. Dash Recharge logic
    if (this.player.dashCharges < this.player.maxDashCharges) {
      this.player.dashTimer++;
      if (this.player.dashTimer >= this.player.dashCooldown) {
        this.player.dashCharges++;
        this.player.dashTimer = 0;
        this.notifyStats();
      }
    }

    // 2. Dash Execution
    if (this.keys['shift'] && !this.player.dashKeyHandled) {
      this.player.dashKeyHandled = true;
      this.triggerDash();
    }

    if (this.player.isDashing) {
      const dashSpeed = 14.0;
      this.player.vx = this.player.dashDirX * dashSpeed;
      this.player.vy = this.player.dashDirY * dashSpeed;
      this.player.dashDuration--;

      // Add ghost trail
      if (this.player.dashDuration % 2 === 0) {
        this.ghostTrails.push({
          x: this.player.x,
          y: this.player.y,
          w: this.player.w,
          h: this.player.h,
          weaponAngle: this.player.weaponAngle,
          weapon: this.getActiveWeapon(),
          alpha: 0.7,
          color: '#38bdf8',
        });
      }

      if (this.player.dashDuration <= 0) {
        this.player.isDashing = false;
        this.player.vx *= 0.3;
        this.player.vy *= 0.3;
      }
    } else {
      // Normal Movement
      let moveDir = 0;
      if (this.keys['a'] || this.keys['arrowleft']) moveDir -= 1;
      if (this.keys['d'] || this.keys['arrowright']) moveDir += 1;

      const effectiveSpeed = this.player.freezeTimer > 0 ? this.player.speed * this.player.freezeSlowFactor : this.player.speed;
      const targetVx = moveDir * effectiveSpeed;
      this.player.vx += (targetVx - this.player.vx) * 0.28;

      // Gravity
      this.player.vy += 0.58;
      if (this.player.vy > 15) this.player.vy = 15;
    }

    // Drop down through semi-solid platforms (Down + Jump or Down key)
    if (this.keys['s'] || this.keys['arrowdown']) {
      this.player.dropThroughTimer = 14;
    }
    if (this.player.dropThroughTimer > 0) {
      this.player.dropThroughTimer--;
    }

    // Jump / Double Jump
    const jumpPressed = this.keys['w'] || this.keys['space'] || this.keys['arrowup'];
    if (jumpPressed && !this.player.jumpKeyHandled) {
      this.player.jumpKeyHandled = true;
      if (this.player.onGround) {
        this.player.vy = this.player.jumpPower;
        this.player.onGround = false;
        this.player.jumpsLeft = this.player.maxJumps - 1;
        sound.playSfx('jump');
        this.createDustPuff(this.player.x + this.player.w / 2, this.player.y + this.player.h);
      } else if (this.player.jumpsLeft > 0) {
        // Double jump in mid-air
        this.player.vy = this.player.jumpPower * 0.95;
        this.player.jumpsLeft--;
        sound.playSfx('jump');
        this.createDustPuff(this.player.x + this.player.w / 2, this.player.y + this.player.h, '#38bdf8');
      }
    }

    // Movement & Collision
    this.player.x += this.player.vx;
    this.handleHorizontalPlatformCollision();

    this.player.y += this.player.vy;
    this.player.onGround = false;
    this.handleVerticalPlatformCollision();

    // 場景左右邊界：走路或衝刺都不能超出地圖
    if (this.player.x < this.worldMinX) {
      this.player.x = this.worldMinX;
      this.player.vx = 0;
    } else if (this.player.x + this.player.w > this.worldMaxX) {
      this.player.x = this.worldMaxX - this.player.w;
      this.player.vx = 0;
    }
    if (this.player.onGround) {
      this.lastSafeX = this.player.x;
      this.lastSafeY = this.player.y;
    } else if (this.player.y > 1000) {
      // 保險：萬一還是掉出地圖，送回最後站過的地面
      this.player.x = this.lastSafeX;
      this.player.y = this.lastSafeY;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.isDashing = false;
    }

    // Weapon Aiming
    const playerCenterX = this.player.x + this.player.w / 2;
    const playerCenterY = this.player.y + this.player.h / 2;
    if (this.touchMode) {
      if (this.keys['touchattack']) {
        // 自動瞄準最近的敵人
        let best: Enemy | null = null;
        let bestD = 520;
        for (const en of this.enemies) {
          if (en.hp <= 0) continue;
          const d = Math.hypot(en.x + en.w / 2 - playerCenterX, en.y + en.h / 2 - playerCenterY);
          if (d < bestD) { bestD = d; best = en; }
        }
        if (best) {
          this.mouse.worldX = best.x + best.w / 2;
          this.mouse.worldY = best.y + best.h / 2;
        } else {
          this.mouse.worldX = playerCenterX + (this.player.facingLeft ? -100 : 100);
          this.mouse.worldY = playerCenterY;
        }
      } else {
        const mx = (this.keys['d'] || this.keys['arrowright'] ? 1 : 0) - (this.keys['a'] || this.keys['arrowleft'] ? 1 : 0);
        this.mouse.worldX = playerCenterX + (mx ? mx * 100 : this.player.facingLeft ? -100 : 100);
        this.mouse.worldY = playerCenterY;
      }
      this.mouse.x = this.mouse.worldX - this.camera.x;
      this.mouse.y = this.mouse.worldY - this.camera.y;
    }
    this.player.weaponAngle = Math.atan2(this.mouse.worldY - playerCenterY, this.mouse.worldX - playerCenterX);
    this.player.facingLeft = this.mouse.worldX < playerCenterX;

    // Visual slash timer
    if (this.player.slashVisualTimer > 0) {
      this.player.slashVisualTimer--;
    }

    // Attack Handling
    if (this.player.attackTimer > 0) this.player.attackTimer--;
    if (this.mouse.down && this.player.attackTimer <= 0 && !this.player.isDashing) {
      this.performAttack();
    }

    // Update Entities
    this.updateProjectilesAndParticles();
    if (this.player.hp <= 0) return;
    this.updateEnemies();
    if (this.player.hp <= 0) return;
    this.updatePickups();
    this.updateFloatingTexts();
    this.updateGhostTrails();

    // Camera follow
    this.camera.x += (this.player.x - this.canvas.width / 2 - this.camera.x) * 0.12;
    this.camera.y += (this.player.y - this.canvas.height / 2 + 30 - this.camera.y) * 0.08;

    // Screen Shake decay
    if (this.screenShake > 0) {
      this.screenShake *= 0.88;
      if (this.screenShake < 0.2) this.screenShake = 0;
    }

    // Update mouse world coordinates
    this.mouse.worldX = this.mouse.x + this.camera.x;
    this.mouse.worldY = this.mouse.y + this.camera.y;
  }

  private handleHorizontalPlatformCollision() {
    for (const plat of this.platforms) {
      if (plat.type === 'wall' || plat.type === 'ground') {
        if (
          this.player.x + this.player.w > plat.x &&
          this.player.x < plat.x + plat.w &&
          this.player.y + this.player.h > plat.y + 6 &&
          this.player.y < plat.y + plat.h
        ) {
          if (this.player.vx > 0) {
            this.player.x = plat.x - this.player.w;
          } else if (this.player.vx < 0) {
            this.player.x = plat.x + plat.w;
          }
          this.player.vx = 0;
        }
      }
    }
  }

  private handleVerticalPlatformCollision() {
    for (const plat of this.platforms) {
      const isWithinX = this.player.x + this.player.w > plat.x && this.player.x < plat.x + plat.w;
      if (!isWithinX) continue;

      if (plat.type === 'platform') {
        // Can jump through from below; land when falling from above if not dropping through
        if (
          this.player.dropThroughTimer === 0 &&
          this.player.vy >= 0 &&
          this.player.y + this.player.h >= plat.y &&
          this.player.y + this.player.h <= plat.y + 16
        ) {
          this.player.y = plat.y - this.player.h;
          this.player.vy = 0;
          this.player.onGround = true;
          this.player.jumpsLeft = this.player.maxJumps;
        }
      } else if (plat.type === 'ground') {
        // Solid ground
        if (this.player.y + this.player.h >= plat.y && this.player.y < plat.y + 20 && this.player.vy >= 0) {
          this.player.y = plat.y - this.player.h;
          this.player.vy = 0;
          this.player.onGround = true;
          this.player.jumpsLeft = this.player.maxJumps;
        }
      }
    }
  }

  // --- Attack Logic ---
  private performAttack() {
    const weapon = this.getActiveWeapon();
    this.player.attackTimer = weapon.attackSpeed;
    this.player.slashVisualTimer = 10;
    this.player.slashVisualAngle = this.player.weaponAngle;

    const angle = this.player.weaponAngle;
    const pCenterX = this.player.x + this.player.w / 2;
    const pCenterY = this.player.y + this.player.h / 2;

    const totalAtk = weapon.damage + this.player.baseAtk;
    const isCrit = Math.random() < this.player.critRate;
    const finalDmg = Math.round(isCrit ? totalAtk * this.player.critDmg : totalAtk);

    if (weapon.type === 'sword' || weapon.type === 'katana' || weapon.type === 'hammer') {
      // Melee Slash
      sound.playSfx('slash');
      const reach = weapon.range;
      const hitX = pCenterX + Math.cos(angle) * (reach * 0.7);
      const hitY = pCenterY + Math.sin(angle) * (reach * 0.7);

      // Slash arc particles
      for (let i = 0; i < 7; i++) {
        const spread = (Math.random() - 0.5) * 0.7;
        this.particles.push({
          x: hitX,
          y: hitY,
          vx: Math.cos(angle + spread) * (Math.random() * 4 + 3),
          vy: Math.sin(angle + spread) * (Math.random() * 4 + 3),
          size: Math.random() * 3 + 2,
          color: isCrit ? '#f59e0b' : weapon.color,
          life: 14,
          maxLife: 14,
        });
      }

      // Check hits on enemies
      this.checkMeleeHits(hitX, hitY, reach, finalDmg, isCrit, weapon.knockback, angle, weapon.element);
      this.checkDummyHit(hitX, hitY, reach, finalDmg, isCrit, weapon.element);
    } else if (weapon.type === 'wand') {
      // Wand Arcane Projectile
      sound.playSfx('shoot');
      this.particles.push({
        x: pCenterX + Math.cos(angle) * 20,
        y: pCenterY + Math.sin(angle) * 20,
        vx: Math.cos(angle) * (weapon.projectileSpeed || 8),
        vy: Math.sin(angle) * (weapon.projectileSpeed || 8),
        size: 7,
        color: weapon.element === 'freeze' ? '#38bdf8' : '#c084fc',
        life: 60,
        maxLife: 60,
        isPlayerBullet: true,
        damage: finalDmg,
        isCrit,
        trail: true,
        element: weapon.element,
      });
    } else if (weapon.type === 'bow') {
      // Crossbow Bolt
      sound.playSfx('shoot');
      this.particles.push({
        x: pCenterX + Math.cos(angle) * 20,
        y: pCenterY + Math.sin(angle) * 20,
        vx: Math.cos(angle) * (weapon.projectileSpeed || 13),
        vy: Math.sin(angle) * (weapon.projectileSpeed || 13),
        size: 5,
        color: '#10b981',
        life: 50,
        maxLife: 50,
        isPlayerBullet: true,
        damage: finalDmg,
        isCrit,
        penetrating: true,
        element: weapon.element,
      });
    } else if (weapon.type === 'shotgun') {
      // Shotgun 5 pellets spread + Recoil!
      sound.playSfx('shoot');
      this.screenShake = 5;
      // Recoil pushes player backwards
      this.player.vx -= Math.cos(angle) * 4;
      this.player.vy -= Math.sin(angle) * 2;

      const count = weapon.projectileCount || 5;
      const baseSpread = weapon.spreadAngle || 0.35;
      for (let i = 0; i < count; i++) {
        const pSpread = (i - (count - 1) / 2) * (baseSpread / count) + (Math.random() - 0.5) * 0.08;
        const pAngle = angle + pSpread;
        this.particles.push({
          x: pCenterX + Math.cos(angle) * 20,
          y: pCenterY + Math.sin(angle) * 20,
          vx: Math.cos(pAngle) * ((weapon.projectileSpeed || 9) + (Math.random() - 0.5) * 2),
          vy: Math.sin(pAngle) * ((weapon.projectileSpeed || 9) + (Math.random() - 0.5) * 2),
          size: 4,
          color: weapon.element === 'burn' ? '#f97316' : '#fbbf24',
          life: 30,
          maxLife: 30,
          isPlayerBullet: true,
          damage: Math.round(finalDmg * 0.6),
          isCrit,
          element: weapon.element,
          flameFlicker: weapon.element === 'burn',
        });
      }
    }
  }

  private checkMeleeHits(
    hitX: number,
    hitY: number,
    range: number,
    damage: number,
    isCrit: boolean,
    knockback: number,
    angle: number,
    element?: StatusEffectType
  ) {
    for (const enemy of this.enemies) {
      if (!enemy || enemy.hp <= 0) continue;
      const eCenterX = enemy.x + enemy.w / 2;
      const eCenterY = enemy.y + enemy.h / 2;
      const dist = Math.hypot(eCenterX - hitX, eCenterY - hitY);

      if (dist < range * 0.75 + enemy.w / 2) {
        this.damageEnemy(enemy, damage, isCrit, knockback, angle, element);
      }
    }
  }

  private checkDummyHit(hitX: number, hitY: number, range: number, damage: number, isCrit: boolean, element?: StatusEffectType) {
    if (!this.dummy) return;
    const dCenterX = this.dummy.x + this.dummy.w / 2;
    const dCenterY = this.dummy.y + this.dummy.h / 2;
    const dist = Math.hypot(dCenterX - hitX, dCenterY - hitY);
    if (dist < range * 0.75 + this.dummy.w / 2) {
      this.increaseCombo();
      sound.playSfx(isCrit ? 'crit' : 'hit');
      this.dummy.hitTimer = 8;
      this.dummy.totalDamage += damage;
      this.createFloatingText(damage, this.dummy.x + 10, this.dummy.y - 10, isCrit ? '#f59e0b' : '#ffffff', isCrit);
      this.screenShake = isCrit ? 4 : 2;

      // Apply element to dummy
      if (element === 'burn') {
        this.dummy.burnTimer = 240;
        sound.playSfx('burn');
        this.createFloatingText('🔥 灼燒!', this.dummy.x + 14, this.dummy.y - 25, '#f97316');
      } else if (element === 'freeze') {
        this.dummy.freezeTimer = 200;
        sound.playSfx('freeze');
        this.createFloatingText('❄️ 凍結!', this.dummy.x + 14, this.dummy.y - 25, '#38bdf8');
      }
    }
  }

  public increaseCombo() {
    this.combo++;
    this.comboTimer = this.maxComboTimer;
    if (this.combo >= 2) {
      sound.playSfx('combo', this.combo);
    }
    this.notifyStats();
  }

  public resetCombo() {
    if (this.combo > 0) {
      this.combo = 0;
      this.comboTimer = 0;
      this.notifyStats();
    }
  }

  public damageEnemy(
    enemy: Enemy,
    damage: number,
    isCrit: boolean,
    knockback: number,
    angle: number,
    element?: StatusEffectType
  ) {
    this.increaseCombo();

    // Combo damage multiplier (up to +60% damage)
    const comboBonus = 1 + Math.min(0.6, Math.floor(this.combo / 4) * 0.05);
    const finalDamage = Math.round(damage * comboBonus);

    enemy.hp -= finalDamage;
    enemy.vx += Math.cos(angle) * knockback;
    enemy.vy -= Math.sin(angle) * (knockback * 0.5) + 1.5;

    sound.playSfx(isCrit ? 'crit' : 'hit');
    this.screenShake = isCrit ? 6 : 3;
    if (isCrit) this.hitStopFrames = 2;

    this.createFloatingText(finalDamage, enemy.x + enemy.w / 2, enemy.y - 10, isCrit ? '#fbbf24' : '#ef4444', isCrit);

    // Hit sparks
    for (let i = 0; i < 5; i++) {
      this.particles.push({
        x: enemy.x + enemy.w / 2,
        y: enemy.y + enemy.h / 2,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        size: Math.random() * 3 + 1,
        color: isCrit ? '#f59e0b' : '#ffffff',
        life: 12,
        maxLife: 12,
      });
    }

    // Apply Status Effects (Burn & Freeze)
    if (element === 'burn') {
      const isNew = !enemy.burnTimer || enemy.burnTimer <= 0;
      enemy.burnTimer = 240; // 4 seconds
      enemy.burnDamage = Math.max(5, Math.round(finalDamage * 0.25));
      sound.playSfx('burn');
      if (isNew) {
        this.createFloatingText('🔥 灼燒!', enemy.x + enemy.w / 2, enemy.y - 25, '#f97316');
      }
      for (let i = 0; i < 6; i++) {
        this.particles.push({
          x: enemy.x + enemy.w / 2,
          y: enemy.y + enemy.h / 2,
          vx: (Math.random() - 0.5) * 4,
          vy: -Math.random() * 4 - 1,
          size: Math.random() * 3 + 2,
          color: Math.random() < 0.5 ? '#f97316' : '#ef4444',
          life: 16,
          maxLife: 16,
          flameFlicker: true,
        });
      }
    } else if (element === 'freeze') {
      const isNew = !enemy.freezeTimer || enemy.freezeTimer <= 0;
      enemy.freezeTimer = 200; // ~3.3 seconds
      enemy.freezeSlowFactor = 0.4; // 60% slow
      sound.playSfx('freeze');
      if (isNew) {
        this.createFloatingText('❄️ 凍結!', enemy.x + enemy.w / 2, enemy.y - 25, '#38bdf8');
      }
      for (let i = 0; i < 6; i++) {
        this.particles.push({
          x: enemy.x + enemy.w / 2,
          y: enemy.y + enemy.h / 2,
          vx: (Math.random() - 0.5) * 5,
          vy: (Math.random() - 0.5) * 5,
          size: Math.random() * 3 + 2,
          color: Math.random() < 0.5 ? '#38bdf8' : '#e0f2fe',
          life: 18,
          maxLife: 18,
        });
      }
    }

    if (enemy.hp <= 0) {
      this.handleEnemyKilled(enemy);
    }

    this.notifyStats();
  }

  private handleEnemyKilled(enemy: Enemy) {
    this.runKills++;
    this.player.totalKills++;

    sound.playSfx(enemy.isBoss ? 'boss_roar' : 'coin');

    // Spawn gold coins
    const coinCount = enemy.isBoss ? 20 : Math.floor(Math.random() * 3) + 2;
    for (let c = 0; c < coinCount; c++) {
      this.pickups.push({
        id: Math.random(),
        type: 'coin',
        x: enemy.x + enemy.w / 2,
        y: enemy.y + enemy.h / 2,
        vx: (Math.random() - 0.5) * 8,
        vy: -Math.random() * 7 - 2,
        value: enemy.isBoss ? 15 : 5,
      });
    }

    // Boss special drop
    if (enemy.isBoss) {
      sound.playSfx('victory');
      this.screenShake = 12;
      this.chests.push({
        id: 9999,
        x: enemy.x,
        y: 450,
        w: 48,
        h: 36,
        opened: false,
        weaponDrop: ALL_WEAPONS.find(w => w.rarity === 'legendary') || ALL_WEAPONS[1],
      });
      this.portals.push({
        x: enemy.x + 100,
        y: 380,
        w: 64,
        h: 100,
        target: 'TOWN',
        label: '榮耀凱旋！返回城鎮 (按 E)',
      });
      if (this.callbacks.onVictory) {
        this.callbacks.onVictory();
      }
    }
  }

  private updateEnemies() {
    if (this.player.hp <= 0) return;
    const pCenterX = this.player.x + this.player.w / 2;
    const pCenterY = this.player.y + this.player.h / 2;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.player.hp <= 0) break;
      const en = this.enemies[i];
      if (!en) continue;
      if (en.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      // Physics
      en.x += en.vx;
      en.y += en.vy;
      en.vx *= 0.88;

      // Handle Burn status effect
      if (en.burnTimer && en.burnTimer > 0) {
        en.burnTimer--;
        if (en.burnTimer % 30 === 0) {
          const bDmg = en.burnDamage || 5;
          en.hp -= bDmg;
          this.createFloatingText(`🔥 ${bDmg}`, en.x + en.w / 2, en.y - 12, '#f97316');
          sound.playSfx('burn');
          if (en.hp <= 0) {
            this.handleEnemyKilled(en);
            continue;
          }
        }
        if (Math.random() < 0.4) {
          this.particles.push({
            x: en.x + Math.random() * en.w,
            y: en.y + en.h - 4,
            vx: (Math.random() - 0.5) * 1.5,
            vy: -Math.random() * 3 - 1,
            size: Math.random() * 3 + 1,
            color: Math.random() < 0.5 ? '#f97316' : '#ef4444',
            life: 14,
            maxLife: 14,
            flameFlicker: true,
          });
        }
      }

      // Handle Freeze status effect
      let slowMultiplier = 1.0;
      if (en.freezeTimer && en.freezeTimer > 0) {
        en.freezeTimer--;
        slowMultiplier = en.freezeSlowFactor || 0.4;
        if (Math.random() < 0.3) {
          this.particles.push({
            x: en.x + Math.random() * en.w,
            y: en.y + Math.random() * en.h,
            vx: (Math.random() - 0.5) * 1,
            vy: (Math.random() - 0.5) * 1,
            size: 2,
            color: '#38bdf8',
            life: 16,
            maxLife: 16,
          });
        }
      }

      const eCenterX = en.x + en.w / 2;
      const eCenterY = en.y + en.h / 2;
      en.dir = pCenterX > eCenterX ? 1 : -1;

      // Enemy specific AI
      if (en.type === 'bat') {
        // Floating sine tracking
        const angle = Math.atan2(pCenterY - eCenterY, pCenterX - eCenterX);
        en.vx += Math.cos(angle) * 0.25 * slowMultiplier;
        en.vy += Math.sin(angle) * 0.25 * slowMultiplier;
      } else if (en.type === 'slime') {
        // Hopping slime
        en.vy += 0.45;
        if (en.y >= 455) {
          en.y = 455;
          en.vy = -6.5 * (slowMultiplier < 1 ? 0.75 : 1);
          en.vx = en.dir * 2.2 * slowMultiplier;
        }
      } else if (en.type === 'skeleton') {
        // Skeleton archer
        en.vy += 0.5;
        if (en.y >= 450) {
          en.y = 450;
          en.vy = 0;
        }
        en.shootTimer += slowMultiplier;
        if (en.shootTimer >= en.shootCooldown) {
          en.shootTimer = 0;
          const bAngle = Math.atan2(pCenterY - eCenterY, pCenterX - eCenterX);
          this.particles.push({
            x: eCenterX,
            y: eCenterY,
            vx: Math.cos(bAngle) * 5.5,
            vy: Math.sin(bAngle) * 5.5,
            size: 5,
            color: '#e2e8f0',
            life: 90,
            maxLife: 90,
            isEnemyBullet: true,
            damage: en.damage,
          });
        }
      } else if (en.type === 'fire_skull') {
        // Flying fire skull
        const dist = Math.hypot(pCenterX - eCenterX, pCenterY - eCenterY);
        if (dist > 160) {
          const angle = Math.atan2(pCenterY - eCenterY, pCenterX - eCenterX);
          en.vx += Math.cos(angle) * 0.3 * slowMultiplier;
          en.vy += Math.sin(angle) * 0.3 * slowMultiplier;
        }
        en.shootTimer += slowMultiplier;
        if (en.shootTimer >= en.shootCooldown) {
          en.shootTimer = 0;
          const bAngle = Math.atan2(pCenterY - eCenterY, pCenterX - eCenterX);
          this.particles.push({
            x: eCenterX,
            y: eCenterY,
            vx: Math.cos(bAngle) * 4.8,
            vy: Math.sin(bAngle) * 4.8,
            size: 6,
            color: '#f97316',
            life: 90,
            maxLife: 90,
            isEnemyBullet: true,
            damage: en.damage,
            element: 'burn',
            flameFlicker: true,
          });
        }
      } else if (en.type === 'goblin') {
        // Berserker goblin
        en.vy += 0.5;
        if (en.y >= 450) {
          en.y = 450;
          en.vy = 0;
        }
        en.vx = en.dir * en.speed * slowMultiplier;
      } else if (en.type === 'boss_belial') {
        // Boss AI
        this.updateBossBelial(en, pCenterX, pCenterY);
      }

      // Check collision damage with player
      const pDist = Math.hypot(pCenterX - eCenterX, pCenterY - eCenterY);
      if (pDist < (en.w / 2 + this.player.w / 2) && !this.player.isDashing) {
        this.damagePlayer(en.damage);
        if (this.player.hp <= 0) break;
      }
    }
  }

  private updateBossBelial(boss: Enemy, pCenterX: number, pCenterY: number) {
    const bCenterX = boss.x + boss.w / 2;
    const bCenterY = boss.y + boss.h / 2;

    // Hover floating
    boss.y = 220 + Math.sin(Date.now() / 400) * 30;

    boss.bossAttackTimer = (boss.bossAttackTimer || 0) + 1;

    // Phase 2 transition at < 50% HP
    if (boss.hp < boss.maxHp * 0.5 && boss.bossPhase === 1) {
      boss.bossPhase = 2;
      sound.playSfx('boss_roar');
      this.screenShake = 10;
      this.createFloatingText('魔王進入狂暴階段！', bCenterX, bCenterY - 40, '#dc2626');
    }

    const cycle = boss.bossPhase === 2 ? 140 : 200;
    const timer = boss.bossAttackTimer % cycle;

    // Attack 1: Ring of Dark Hellfire
    if (timer === 40 || (boss.bossPhase === 2 && timer === 80)) {
      sound.playSfx('shoot');
      const bullets = boss.bossPhase === 2 ? 14 : 9;
      for (let b = 0; b < bullets; b++) {
        const ringAngle = (b / bullets) * Math.PI * 2 + (boss.bossAttackTimer * 0.05);
        this.particles.push({
          x: bCenterX,
          y: bCenterY,
          vx: Math.cos(ringAngle) * 4.2,
          vy: Math.sin(ringAngle) * 4.2,
          size: 6,
          color: '#ef4444',
          life: 120,
          maxLife: 120,
          isEnemyBullet: true,
          damage: 14,
          element: 'burn',
          flameFlicker: true,
        });
      }
    }

    // Attack 2: Aimed Triple Blast
    if (timer === 110) {
      sound.playSfx('shoot');
      const targetAngle = Math.atan2(pCenterY - bCenterY, pCenterX - bCenterX);
      for (let offset = -1; offset <= 1; offset++) {
        const ang = targetAngle + offset * 0.25;
        this.particles.push({
          x: bCenterX,
          y: bCenterY,
          vx: Math.cos(ang) * 6.2,
          vy: Math.sin(ang) * 6.2,
          size: 7,
          color: '#9333ea',
          life: 90,
          maxLife: 90,
          isEnemyBullet: true,
          damage: 18,
          element: 'burn',
          flameFlicker: true,
        });
      }
    }
  }

  private damagePlayer(amount: number, element?: StatusEffectType) {
    if (this.player.isDashing || this.player.hp <= 0) return;

    // Reset combo counter on taking damage!
    this.resetCombo();

    const actualDamage = Math.max(1, Math.round(amount - this.player.defense));
    this.player.hp -= actualDamage;

    sound.playSfx('player_hurt');
    this.screenShake = 6;
    this.hitStopFrames = 3;

    this.createFloatingText(`-${actualDamage}`, this.player.x + this.player.w / 2, this.player.y - 10, '#ef4444');

    // Apply status effect to player
    if (element === 'burn') {
      const isNew = this.player.burnTimer <= 0;
      this.player.burnTimer = 180;
      sound.playSfx('burn');
      if (isNew) {
        this.createFloatingText('🔥 灼燒中!', this.player.x + this.player.w / 2, this.player.y - 25, '#f97316');
      }
    } else if (element === 'freeze') {
      const isNew = this.player.freezeTimer <= 0;
      this.player.freezeTimer = 150;
      sound.playSfx('freeze');
      if (isNew) {
        this.createFloatingText('❄️ 緩速凍結!', this.player.x + this.player.w / 2, this.player.y - 25, '#38bdf8');
      }
    }

    if (this.player.hp <= 0) {
      this.handlePlayerDeath();
    } else {
      this.notifyStats();
    }
  }

  private handlePlayerDeath() {
    this.player.hp = 0;
    this.screenShake = 12;
    sound.playSfx('player_hurt');
    this.notifyStats();

    if (this.callbacks.onPlayerDeath) {
      this.callbacks.onPlayerDeath({
        goldKept: this.player.gold,
        floor: this.floor,
        kills: this.runKills,
      });
    }

    // Pause physics updates so the game loop halts during death modal
    this.isPaused = true;
  }

  private updateProjectilesAndParticles() {
    if (this.player.hp <= 0) return;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      if (this.player.hp <= 0) break;
      const p = this.particles[i];
      if (!p) continue;
      p.x += p.vx;
      p.y += p.vy;
      p.life--;

      // Player projectile collision with enemies
      if (p.isPlayerBullet) {
        for (const enemy of this.enemies) {
          if (!enemy || enemy.hp <= 0) continue;
          const dist = Math.hypot(enemy.x + enemy.w / 2 - p.x, enemy.y + enemy.h / 2 - p.y);
          if (dist < enemy.w / 2 + p.size) {
            this.damageEnemy(enemy, p.damage || 15, !!p.isCrit, 4, Math.atan2(p.vy, p.vx), p.element);
            if (!p.penetrating) {
              p.life = 0;
              break;
            }
          }
        }

        // Also hit dummy in town
        if (this.dummy && p.life > 0) {
          const dDist = Math.hypot(this.dummy.x + this.dummy.w / 2 - p.x, this.dummy.y + this.dummy.h / 2 - p.y);
          if (dDist < this.dummy.w / 2 + p.size) {
            this.checkDummyHit(this.dummy.x + 10, this.dummy.y - 10, 50, p.damage || 15, !!p.isCrit, p.element);
            p.life = 0;
          }
        }
      }

      // Enemy bullet collision with player
      if (p.isEnemyBullet) {
        const pCenterX = this.player.x + this.player.w / 2;
        const pCenterY = this.player.y + this.player.h / 2;
        const dist = Math.hypot(pCenterX - p.x, pCenterY - p.y);
        if (dist < this.player.w / 2 + p.size && !this.player.isDashing) {
          this.damagePlayer(p.damage || 12, p.element);
          p.life = 0;
          if (this.player.hp <= 0) break;
        }
      }

      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  private updatePickups() {
    const pCenterX = this.player.x + this.player.w / 2;
    const pCenterY = this.player.y + this.player.h / 2;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pick = this.pickups[i];
      pick.x += pick.vx;
      pick.y += pick.vy;
      pick.vy += 0.35;
      pick.vx *= 0.94;

      if (pick.y > 465) {
        pick.y = 465;
        pick.vy = -pick.vy * 0.4;
      }

      // Magnetic attraction to player
      const dist = Math.hypot(pCenterX - pick.x, pCenterY - pick.y);
      if (dist < 120) {
        pick.vx += (pCenterX - pick.x) * 0.08;
        pick.vy += (pCenterY - pick.y) * 0.08;
      }

      // Collection
      if (dist < 26) {
        if (pick.type === 'coin') {
          this.player.gold += pick.value;
          this.runCoinsGained += pick.value;
          sound.playSfx('coin');
          this.createFloatingText(`+${pick.value} 🪙`, pick.x, pick.y - 15, '#fbbf24');
        } else if (pick.type === 'weapon' && pick.weaponData) {
          // Add or replace weapon
          const newW = pick.weaponData;
          if (this.player.weapons.length < 2) {
            this.player.weapons.push(newW);
            this.player.activeWeaponIdx = this.player.weapons.length - 1;
          } else {
            this.player.weapons[this.player.activeWeaponIdx] = newW;
          }
          sound.playSfx('chest');
          this.createFloatingText(`獲得武器: ${newW.name}!`, pick.x, pick.y - 20, newW.color);
        }
        this.pickups.splice(i, 1);
        this.saveProgress();
        this.notifyStats();
      }
    }
  }

  private updateFloatingTexts() {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy;
      ft.alpha -= 0.022;
      if (ft.alpha <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  private updateGhostTrails() {
    for (let i = this.ghostTrails.length - 1; i >= 0; i--) {
      const gt = this.ghostTrails[i];
      gt.alpha -= 0.06;
      if (gt.alpha <= 0) {
        this.ghostTrails.splice(i, 1);
      }
    }
  }

  public createFloatingText(text: string | number, x: number, y: number, color = '#ffffff', isCrit = false) {
    this.floatingTexts.push({
      id: Math.random(),
      text: String(text),
      x,
      y,
      vy: isCrit ? -2.2 : -1.4,
      alpha: 1,
      color,
      isCrit,
    });
  }

  private createDustPuff(x: number, y: number, color = '#e2e8f0') {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 4,
        vy: -Math.random() * 2,
        size: Math.random() * 3 + 2,
        color,
        life: 14,
        maxLife: 14,
      });
    }
  }

  private notifyStats() {
    if (this.callbacks.onStatsChange) {
      const rechargePct = this.player.dashCooldown > 0 ? (this.player.dashTimer / this.player.dashCooldown) : 1;
      this.callbacks.onStatsChange({
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        gold: this.player.gold,
        dashCharges: this.player.dashCharges,
        maxDashCharges: this.player.maxDashCharges,
        dashRechargePct: rechargePct,
        scene: this.scene,
        floor: this.floor,
        weapon: this.getActiveWeapon(),
        weapons: this.player.weapons,
        activeWeaponIdx: this.player.activeWeaponIdx,
        bossHp: this.bossEntity?.hp,
        bossMaxHp: this.bossEntity?.maxHp,
        bossName: this.bossEntity?.name,
        combo: this.combo,
        comboTimer: this.comboTimer,
        maxComboTimer: this.maxComboTimer,
        playerBurnTimer: this.player.burnTimer,
        playerFreezeTimer: this.player.freezeTimer,
      });
    }
  }

  // --- Rendering ---
  public render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.save();

    // Screen Shake
    if (this.screenShake > 0) {
      const shakeX = (Math.random() - 0.5) * this.screenShake * 2;
      const shakeY = (Math.random() - 0.5) * this.screenShake * 2;
      ctx.translate(shakeX, shakeY);
    }

    // Camera Transform
    ctx.translate(-Math.floor(this.camera.x), -Math.floor(this.camera.y));

    // 1. Draw Background
    this.renderBackground(ctx);

    // 2. Draw Platforms & Environment
    this.renderPlatforms(ctx);

    // 3. Draw Portals & NPCs
    this.renderPortalsAndNpcs(ctx);

    // 4. Draw Chests & Pickups
    this.renderChestsAndPickups(ctx);

    // 5. Draw Enemies
    this.renderEnemies(ctx);

    // 6. Draw Player (with Cape, Scarf, and 360 Weapon)
    this.renderGhostTrails(ctx);
    this.renderPlayer(ctx);

    // 7. Draw Projectiles & Particles
    this.renderParticles(ctx);

    // 8. Draw Floating Numbers
    this.renderFloatingTexts(ctx);

    ctx.restore();
  }

  private renderBackground(ctx: CanvasRenderingContext2D) {
    const viewW = this.canvas.width;
    const viewH = this.canvas.height;
    const camX = this.camera.x;
    const camY = this.camera.y;

    if (this.scene === 'TOWN') {
      // Warm sunset sky
      const skyGrad = ctx.createLinearGradient(0, camY, 0, camY + viewH);
      skyGrad.addColorStop(0, '#2d1b38');
      skyGrad.addColorStop(0.5, '#5c2c4a');
      skyGrad.addColorStop(1, '#9b4c48');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(camX, camY, viewW, viewH);

      // Distant desert dunes & oasis silhouette
      ctx.fillStyle = '#4a2538';
      ctx.beginPath();
      ctx.arc(camX + 300, camY + 440, 400, Math.PI, 0);
      ctx.arc(camX + 900, camY + 450, 480, Math.PI, 0);
      ctx.fill();
    } else {
      // Dungeon Abyss
      const isFloor2 = this.floor === 2;
      const isBoss = this.floor === 3;
      const bgGrad = ctx.createLinearGradient(0, camY, 0, camY + viewH);
      if (isBoss) {
        bgGrad.addColorStop(0, '#2a0808');
        bgGrad.addColorStop(1, '#0f0505');
      } else if (isFloor2) {
        bgGrad.addColorStop(0, '#2e140d');
        bgGrad.addColorStop(1, '#150a08');
      } else {
        bgGrad.addColorStop(0, '#0f172a');
        bgGrad.addColorStop(1, '#090d16');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(camX, camY, viewW, viewH);

      // Background dungeon brick patterns
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.lineWidth = 1;
      for (let x = Math.floor(camX / 60) * 60; x < camX + viewW + 60; x += 60) {
        for (let y = Math.floor(camY / 40) * 40; y < camY + viewH + 40; y += 40) {
          ctx.strokeRect(x, y, 58, 38);
        }
      }
    }
  }

  private renderPlatforms(ctx: CanvasRenderingContext2D) {
    for (const p of this.platforms) {
      if (this.scene === 'TOWN') {
        ctx.fillStyle = p.type === 'ground' ? '#65a30d' : '#ca8a04';
        ctx.fillRect(p.x, p.y, p.w, 4);
        ctx.fillStyle = p.type === 'ground' ? '#44403c' : '#78350f';
        ctx.fillRect(p.x, p.y + 4, p.w, p.h - 4);
      } else {
        const topColor = this.floor === 3 ? '#b91c1c' : this.floor === 2 ? '#ea580c' : '#059669';
        const bodyColor = this.floor === 3 ? '#450a0a' : this.floor === 2 ? '#431407' : '#1e293b';
        ctx.fillStyle = topColor;
        ctx.fillRect(p.x, p.y, p.w, 3);
        ctx.fillStyle = bodyColor;
        ctx.fillRect(p.x, p.y + 3, p.w, p.h - 3);

        // Platform border highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      }
    }
  }

  private renderPortalsAndNpcs(ctx: CanvasRenderingContext2D) {
    // Portals
    for (const port of this.portals) {
      // Swirling portal vortex
      const time = Date.now() / 300;
      const grad = ctx.createRadialGradient(
        port.x + port.w / 2,
        port.y + port.h / 2,
        5,
        port.x + port.w / 2,
        port.y + port.h / 2,
        port.w / 2
      );
      grad.addColorStop(0, '#c084fc');
      grad.addColorStop(0.6, '#7e22ce');
      grad.addColorStop(1, 'rgba(30, 27, 75, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(port.x + port.w / 2, port.y + port.h / 2, port.w / 2, port.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Portal stones
      ctx.fillStyle = '#475569';
      ctx.fillRect(port.x - 6, port.y, 8, port.h);
      ctx.fillRect(port.x + port.w - 2, port.y, 8, port.h);
      ctx.fillRect(port.x - 8, port.y - 8, port.w + 16, 12);

      // Label floating above
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(port.label, port.x + port.w / 2, port.y - 14);
    }

    if (this.scene === 'TOWN') {
      // Chef Hans NPC
      const chefX = 490;
      const chefY = 412;

      // Tavern sign
      ctx.fillStyle = '#78350f';
      ctx.fillRect(440, 320, 100, 24);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🍖 綠洲料理屋', 490, 336);

      // Chef sprite
      ctx.fillStyle = '#d97706';
      ctx.fillRect(chefX - 14, chefY - 24, 28, 32); // Chef apron
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(chefX - 12, chefY - 38, 24, 14); // Chef hat
      ctx.fillStyle = '#fbcfe8';
      ctx.fillRect(chefX - 10, chefY - 20, 20, 10); // Face

      // Chef prompt
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('👨‍🍳 漢斯大廚 [按 E 享用美食]', chefX, chefY - 48);

      // Training Dummy
      if (this.dummy) {
        ctx.fillStyle = this.dummy.hitTimer > 0 ? '#ef4444' : '#b45309';
        ctx.fillRect(this.dummy.x, this.dummy.y - this.dummy.h, this.dummy.w, this.dummy.h);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(this.dummy.x + 4, this.dummy.y - this.dummy.h + 8, this.dummy.w - 8, 12);

        // Dummy text
        ctx.fillStyle = '#94a3b8';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('木樁假人 (測試傷害/連擊)', this.dummy.x + this.dummy.w / 2, this.dummy.y - this.dummy.h - 10);

        // Status effects indicators on dummy
        if (this.dummy.burnTimer && this.dummy.burnTimer > 0) {
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 2;
          ctx.strokeRect(this.dummy.x - 2, this.dummy.y - this.dummy.h - 2, this.dummy.w + 4, this.dummy.h + 4);
          ctx.fillStyle = '#f97316';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText('🔥 灼燒中', this.dummy.x + this.dummy.w / 2, this.dummy.y - this.dummy.h - 22);
        } else if (this.dummy.freezeTimer && this.dummy.freezeTimer > 0) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.strokeRect(this.dummy.x - 2, this.dummy.y - this.dummy.h - 2, this.dummy.w + 4, this.dummy.h + 4);
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText('❄️ 凍結中', this.dummy.x + this.dummy.w / 2, this.dummy.y - this.dummy.h - 22);
        }

        if (this.dummy.hitTimer > 0) this.dummy.hitTimer--;
      }
    }
  }

  private renderChestsAndPickups(ctx: CanvasRenderingContext2D) {
    // Chests
    for (const c of this.chests) {
      ctx.fillStyle = c.opened ? '#475569' : '#d97706';
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(c.x + c.w / 2 - 4, c.y + 4, 8, 8); // Lock clasp

      if (!c.opened) {
        ctx.fillStyle = '#fde047';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('寶箱 [按 E 開啟]', c.x + c.w / 2, c.y - 8);
      }
    }

    // Pickups (Coins / Weapons)
    for (const p of this.pickups) {
      if (p.type === 'coin') {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'weapon' && p.weaponData) {
        ctx.fillStyle = p.weaponData.color;
        ctx.fillRect(p.x - 10, p.y - 4, 20, 8);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.weaponData.name, p.x, p.y - 12);
      }
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D) {
    for (const en of this.enemies) {
      if (!en) continue;
      if (en.isBoss) {
        // Belial Boss rendering
        this.renderBossBelial(ctx, en);
        continue;
      }

      ctx.fillStyle = en.color;
      ctx.fillRect(en.x, en.y, en.w, en.h);

      // Eye details
      ctx.fillStyle = '#ffffff';
      const eyeOffset = en.dir === 1 ? en.w - 10 : 4;
      ctx.fillRect(en.x + eyeOffset, en.y + 6, 6, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(en.x + eyeOffset + (en.dir === 1 ? 2 : 0), en.y + 8, 3, 3);

      // Health bar above enemy
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(en.x, en.y - 10, en.w, 4);
      ctx.fillStyle = '#ef4444';
      const hpPct = Math.max(0, en.hp / en.maxHp);
      ctx.fillRect(en.x, en.y - 10, en.w * hpPct, 4);

      // Status Effects Visual Indicators on Enemy
      if (en.burnTimer && en.burnTimer > 0) {
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2;
        ctx.strokeRect(en.x - 2, en.y - 2, en.w + 4, en.h + 4);
        ctx.fillStyle = '#f97316';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔥 灼燒', en.x + en.w / 2, en.y - 14);
      } else if (en.freezeTimer && en.freezeTimer > 0) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(en.x - 2, en.y - 2, en.w + 4, en.h + 4);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('❄️ 凍結', en.x + en.w / 2, en.y - 14);
      }
    }
  }

  private renderBossBelial(ctx: CanvasRenderingContext2D, boss: Enemy) {
    // Demonic Skull Lord Belial
    const bCenterX = boss.x + boss.w / 2;
    const bCenterY = boss.y + boss.h / 2;

    // Boss Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(bCenterX, 480, 50, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Demon Skull Body
    ctx.fillStyle = boss.bossPhase === 2 ? '#b91c1c' : '#7f1d1d';
    ctx.fillRect(boss.x, boss.y, boss.w, boss.h);

    // Status effect border on boss
    if (boss.burnTimer && boss.burnTimer > 0) {
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 3;
      ctx.strokeRect(boss.x - 4, boss.y - 4, boss.w + 8, boss.h + 8);
    } else if (boss.freezeTimer && boss.freezeTimer > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(boss.x - 4, boss.y - 4, boss.w + 8, boss.h + 8);
    }

    // Horns
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.moveTo(boss.x + 8, boss.y);
    ctx.lineTo(boss.x - 16, boss.y - 28);
    ctx.lineTo(boss.x + 18, boss.y - 6);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(boss.x + boss.w - 8, boss.y);
    ctx.lineTo(boss.x + boss.w + 16, boss.y - 28);
    ctx.lineTo(boss.x + boss.w - 18, boss.y - 6);
    ctx.fill();

    // Glowing Eyes
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(bCenterX - 18, bCenterY - 14, 10, 10);
    ctx.fillRect(bCenterX + 8, bCenterY - 14, 10, 10);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(bCenterX - 16, bCenterY - 12, 6, 6);
    ctx.fillRect(bCenterX + 10, bCenterY - 12, 6, 6);

    // Teeth
    ctx.fillStyle = '#f8fafc';
    for (let t = 0; t < 5; t++) {
      ctx.fillRect(boss.x + 12 + t * 9, boss.y + boss.h - 14, 6, 10);
    }

    // Boss Health Bar on top of arena
    ctx.save();
    const barW = 400;
    const barX = this.camera.x + (this.canvas.width - barW) / 2;
    const barY = this.camera.y + 40;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillRect(barX - 4, barY - 4, barW + 8, 24);
    ctx.fillStyle = '#374151';
    ctx.fillRect(barX, barY, barW, 16);

    const bHpPct = Math.max(0, boss.hp / boss.maxHp);
    ctx.fillStyle = boss.bossPhase === 2 ? '#dc2626' : '#991b1b';
    ctx.fillRect(barX, barY, barW * bHpPct, 16);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${boss.name} (${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp})`, barX + barW / 2, barY + 13);
    ctx.restore();
  }

  private renderGhostTrails(ctx: CanvasRenderingContext2D) {
    for (const gt of this.ghostTrails) {
      ctx.save();
      ctx.globalAlpha = gt.alpha;
      ctx.fillStyle = gt.color;
      ctx.fillRect(gt.x, gt.y, gt.w, gt.h);
      ctx.restore();
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D) {
    const p = this.player;
    const pCenterX = p.x + p.w / 2;
    const pCenterY = p.y + p.h / 2;

    ctx.save();
    ctx.translate(pCenterX, pCenterY);

    if (p.isDashing) {
      ctx.globalAlpha = 0.65;
    }

    // Teal scarf / cape
    ctx.fillStyle = '#0d9488';
    const capeTilt = (p.vx * -1.8) + (p.isDashing ? -p.dashDirX * 12 : 0);
    ctx.beginPath();
    ctx.moveTo(p.facingLeft ? 6 : -6, -6);
    ctx.lineTo(p.facingLeft ? 16 + capeTilt : -16 + capeTilt, 14);
    ctx.lineTo(p.facingLeft ? 8 + capeTilt : -8 + capeTilt, 18);
    ctx.closePath();
    ctx.fill();

    // Armor Body
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-p.w / 2, -p.h / 2 + 8, p.w, p.h - 14);

    // Status visual overlay on player
    if (p.burnTimer > 0) {
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.strokeRect(-p.w / 2 - 2, -p.h / 2 - 2, p.w + 4, p.h + 4);
    } else if (p.freezeTimer > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(-p.w / 2 - 2, -p.h / 2 - 2, p.w + 4, p.h + 4);
    }

    // Knight Helmet
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-p.w / 2 - 1, -p.h / 2, p.w + 2, 14);
    // Visor slit
    ctx.fillStyle = '#0f172a';
    const visorX = p.facingLeft ? -p.w / 2 : -2;
    ctx.fillRect(visorX, -p.h / 2 + 5, 12, 4);

    // Boots
    ctx.fillStyle = '#475569';
    ctx.fillRect(-p.w / 2 + 2, p.h / 2 - 6, 8, 6);
    ctx.fillRect(p.w / 2 - 10, p.h / 2 - 6, 8, 6);

    // 360° Mouse Aiming Weapon Rendering
    const weapon = this.getActiveWeapon();
    ctx.save();
    ctx.rotate(p.weaponAngle);

    // Weapon blade / barrel
    ctx.fillStyle = weapon.color;
    ctx.fillRect(8, -3, weapon.bladeLength, 6);

    // Weapon Hilt / Grip
    ctx.fillStyle = '#b45309';
    ctx.fillRect(4, -5, 5, 10);

    // Slash Trail Visual Effect
    if (p.slashVisualTimer > 0) {
      const swingPct = (10 - p.slashVisualTimer) / 10;
      ctx.strokeStyle = weapon.color;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.8 * (1 - swingPct);
      ctx.beginPath();
      ctx.arc(0, 0, weapon.range * 0.7, -0.6 + swingPct * 0.8, 0.6 + swingPct * 0.8);
      ctx.stroke();
    }

    ctx.restore();

    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D) {
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = ft.alpha;
      ctx.fillStyle = ft.color;
      ctx.font = ft.isCrit ? 'bold 18px sans-serif' : 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  // --- Game Loop Management ---
  public start() {
    if (this.isRunning) return;
    this.isRunning = true;

    const loop = () => {
      this.update();
      this.render();
      if (this.isRunning) {
        this.animFrameId = requestAnimationFrame(loop);
      }
    };

    this.animFrameId = requestAnimationFrame(loop);
  }

  public stop() {
    this.isRunning = false;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
    }
  }

  public setPaused(p: boolean) {
    this.isPaused = p;
  }

  public getPaused(): boolean {
    return this.isPaused;
  }
}
