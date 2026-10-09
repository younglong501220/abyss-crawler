export type GameScene = 'TOWN' | 'DUNGEON';

export type WeaponType = 'sword' | 'katana' | 'hammer' | 'wand' | 'bow' | 'shotgun';
export type WeaponRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type StatusEffectType = 'burn' | 'freeze';

export interface Weapon {
  id: string;
  name: string;
  type: WeaponType;
  rarity: WeaponRarity;
  damage: number;
  attackSpeed: number; // in frames or ms interval
  range: number;
  knockback: number;
  projectileSpeed?: number;
  projectileCount?: number;
  spreadAngle?: number; // radians
  description: string;
  color: string;
  bladeLength: number;
  element?: StatusEffectType;
  elementChance?: number; // 0 to 1
  elementDuration?: number; // in frames
}

export interface FoodItem {
  id: string;
  name: string;
  emoji: string;
  cost: number;
  desc: string;
  buffDesc: string;
  maxHp?: number;
  atk?: number;
  speed?: number;
  dashCooldownPct?: number; // e.g. 0.15 for 15% reduction
  critRate?: number; // e.g. 0.05 for 5%
  critDmg?: number;
  defense?: number;
}

export interface PlayerStats {
  maxHp: number;
  hp: number;
  atk: number;
  speed: number;
  defense: number;
  critRate: number; // e.g. 0.1 = 10%
  critDmg: number; // e.g. 1.5 = 150%
  dashCooldown: number; // in frames (e.g., 40 frames)
  gold: number;
  mealsEaten: Record<string, number>;
  totalKills: number;
  highestFloor: number;
}

export interface Enemy {
  id: number;
  type: 'slime' | 'bat' | 'skeleton' | 'fire_skull' | 'goblin' | 'boss_belial';
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  dir: number; // 1 or -1
  shootTimer: number;
  shootCooldown: number;
  color: string;
  isGrounded?: boolean;
  bossPhase?: number;
  bossAttackTimer?: number;
  isBoss?: boolean;
  // Status Effects
  burnTimer?: number;
  burnDamage?: number;
  freezeTimer?: number;
  freezeSlowFactor?: number;
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  type: 'ground' | 'platform' | 'wall' | 'spike';
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  alpha?: number;
  isEnemyBullet?: boolean;
  isPlayerBullet?: boolean;
  damage?: number;
  isCrit?: boolean;
  penetrating?: boolean;
  trail?: boolean;
  element?: StatusEffectType;
  flameFlicker?: boolean;
}

export interface GhostTrail {
  x: number;
  y: number;
  w: number;
  h: number;
  weaponAngle: number;
  weapon: Weapon;
  alpha: number;
  color: string;
}

export interface FloatingText {
  id: number;
  text: string;
  x: number;
  y: number;
  vy: number;
  alpha: number;
  color: string;
  isCrit?: boolean;
}

export interface Pickup {
  id: number;
  type: 'coin' | 'food' | 'weapon';
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number; // coin amount or heal amount
  weaponData?: Weapon;
  label?: string;
}

export interface Chest {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  opened: boolean;
  weaponDrop?: Weapon;
}

export interface TrainingDummy {
  x: number;
  y: number;
  w: number;
  h: number;
  hitTimer: number;
  totalDamage: number;
  dps: number;
  burnTimer?: number;
  freezeTimer?: number;
}

export interface Portal {
  x: number;
  y: number;
  w: number;
  h: number;
  target: 'DUNGEON' | 'NEXT_FLOOR' | 'TOWN';
  label: string;
}
