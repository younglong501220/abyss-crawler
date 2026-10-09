import { Weapon } from '../types/game';

export const STARTER_WEAPON: Weapon = {
  id: 'starter_sword',
  name: '冒險者短劍',
  type: 'sword',
  rarity: 'common',
  damage: 16,
  attackSpeed: 16, // lower = faster
  range: 52,
  knockback: 6,
  description: '年輕冒險者隨身配戴的輕快鐵劍，揮舞靈活。',
  color: '#e2e8f0',
  bladeLength: 26,
};

export const ALL_WEAPONS: Weapon[] = [
  STARTER_WEAPON,
  {
    id: 'steel_broadsword',
    name: '精鋼闊劍',
    type: 'sword',
    rarity: 'rare',
    damage: 28,
    attackSpeed: 24,
    range: 65,
    knockback: 10,
    description: '厚重的雙手闊劍，雖然揮動較慢，但能擊退強大的魔物。',
    color: '#94a3b8',
    bladeLength: 35,
  },
  {
    id: 'hellfire_blade',
    name: '烈焰赤霄劍',
    type: 'sword',
    rarity: 'epic',
    damage: 32,
    attackSpeed: 20,
    range: 68,
    knockback: 8,
    element: 'burn',
    elementChance: 1.0,
    elementDuration: 240, // 4 seconds
    description: '灌注地獄烈火的赤刃，命中點燃目標造成持續【灼燒 Burn】烈焰傷害！',
    color: '#f97316',
    bladeLength: 36,
  },
  {
    id: 'frost_staff',
    name: '冰霜極光權杖',
    type: 'wand',
    rarity: 'epic',
    damage: 22,
    attackSpeed: 18,
    range: 240,
    knockback: 4,
    projectileSpeed: 9,
    element: 'freeze',
    elementChance: 1.0,
    elementDuration: 200, // ~3.3 seconds
    description: '發射晶瑩霜華冰晶，命中使目標陷入【凍結 Freeze】大幅減速 60%！',
    color: '#38bdf8',
    bladeLength: 26,
  },
  {
    id: 'muramasa_katana',
    name: '妖刀·村正',
    type: 'katana',
    rarity: 'epic',
    damage: 24,
    attackSpeed: 12,
    range: 58,
    knockback: 5,
    description: '散發血紅殺氣的東方太刀，攻速極快且極易造成暴擊！',
    color: '#ef4444',
    bladeLength: 32,
  },
  {
    id: 'apprentice_wand',
    name: '奧術飛彈權杖',
    type: 'wand',
    rarity: 'rare',
    damage: 18,
    attackSpeed: 20,
    range: 220,
    knockback: 4,
    projectileSpeed: 8,
    description: '引導奧術能量，向滑鼠方向發射帶微弱追蹤特性的能量法球。',
    color: '#a855f7',
    bladeLength: 22,
  },
  {
    id: 'elven_crossbow',
    name: '精靈貫穿重弩',
    type: 'bow',
    rarity: 'rare',
    damage: 36,
    attackSpeed: 28,
    range: 350,
    knockback: 7,
    projectileSpeed: 14,
    description: '森林精靈工匠打造的強力弩弓，箭矢射速極高。',
    color: '#10b981',
    bladeLength: 24,
  },
  {
    id: 'dwarf_shotgun',
    name: '矮人爆裂霰彈槍',
    type: 'shotgun',
    rarity: 'epic',
    damage: 12, // per pellet
    attackSpeed: 34,
    range: 180,
    knockback: 11,
    projectileCount: 5,
    projectileSpeed: 9,
    spreadAngle: 0.35,
    element: 'burn',
    elementChance: 0.6,
    elementDuration: 180,
    description: '近距離噴射5枚鉛彈破片與火花，具備後座力並機率引燃目標！',
    color: '#f59e0b',
    bladeLength: 25,
  },
  {
    id: 'holy_greatsword',
    name: '聖劍·艾斯卡諾',
    type: 'sword',
    rarity: 'legendary',
    damage: 52,
    attackSpeed: 22,
    range: 75,
    knockback: 12,
    description: '傳說中受神聖祝福的光芒巨劍，揮砍時釋放金色神聖劍氣！',
    color: '#fbbf24',
    bladeLength: 42,
  },
];

export function getRandomWeaponDrop(floor: number): Weapon {
  const pool = ALL_WEAPONS.filter(w => w.id !== 'starter_sword');
  if (floor >= 2) {
    // higher chance for epic and legendary on deeper floors
    const roll = Math.random();
    if (roll < 0.25) return ALL_WEAPONS.find(w => w.rarity === 'legendary') || pool[0];
    if (roll < 0.65) return ALL_WEAPONS.find(w => w.rarity === 'epic') || pool[0];
  }
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
}
