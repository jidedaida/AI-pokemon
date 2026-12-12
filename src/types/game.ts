export type PokemonType =
  | 'Fire'
  | 'Water'
  | 'Grass'
  | 'Electric'
  | 'Ice'
  | 'Fighting'
  | 'Poison'
  | 'Ground'
  | 'Flying'
  | 'Psychic'
  | 'Bug'
  | 'Rock'
  | 'Ghost'
  | 'Dragon'
  | 'Dark'
  | 'Steel'
  | 'Fairy'
  | 'Normal';

export type TagRarity = 2 | 3 | 4 | 5 | 6;

/** 游艺机实体星盘注塑塑料外壳色系：白盘(2~4★)、闪蓝星盘(5★)、纯黑超级星盘(6★)、经典紫金盘(Legacy) */
export type TagShellType = 'white' | 'star' | 'black' | 'legacy';

export type SpecialMechanic = 'DYNAMAX' | 'MEGA' | 'BOND' | 'Z_MOVE' | null;

export interface MoveDef {
  name: string;
  type: PokemonType;
  category: 'Physical' | 'Special';
  power: number;
  vfx:
    | 'fire'
    | 'water'
    | 'grass'
    | 'electric'
    | 'ice'
    | 'psychic'
    | 'dragon'
    | 'fighting'
    | 'ghost'
    | 'dark'
    | 'flying'
    | 'rock'
    | 'fairy';
}

export interface TagDef {
  tagId: string;
  arcadeCode: string;
  series: string;
  shellType: TagShellType;
  speciesId: number;
  name: string;
  enName: string;
  rarity: TagRarity;
  energy: number;
  types: PokemonType[];
  hp: number;
  atk: number;
  spAtk: number;
  def: number;
  spDef: number;
  spd: number;
  move: MoveDef;
  mechanic: SpecialMechanic;
  mechanicLabel?: string;
  rouletteSlots: [number, number, number, number, number, number];
  frontSprite: string;
  backSprite: string;
  artwork: string;
  /** 明星宝可梦专属卡面插画（全幅渲染） */
  illustration?: string;
  /** 明星宝可梦插画主体焦点坐标（CSS object-position，如 '50% 40%'） */
  illustrationFocus?: string;
  model3d?: string;
  cry: string;
  description: string;
  /** 是否为 6★ 明星宝可梦 */
  isOfficialSuperstar?: boolean;
}

export interface OwnedTag {
  instanceId: string;
  tagId: string;
  obtainedAt: number;
  obtainedBall: BallType;
  serialNo: string;
}

export type BallType = 'poke-ball' | 'great-ball' | 'ultra-ball' | 'master-ball';

export interface BallDef {
  id: BallType;
  name: string;
  multiplier: number;
  color: string;
  glow: string;
  icon: string;
  weight: number;
}

export interface AreaDef {
  id: string;
  name: string;
  subtitle: string;
  themeGradient: string;
  arenaBg: string;
  accentColor: string;
  bossPool: string[];
  minionPool: string[];
}

export interface BattleUnit {
  uid: string;
  tag: TagDef;
  currentHp: number;
  maxHp: number;
  catchGauge: number;
  fainted: boolean;
  isBoss?: boolean;
  caught?: boolean;
}

export type GameScreen = 'title' | 'area_select' | 'team_setup' | 'battle' | 'grass_explore' | 'binder';

export type BattlePhase =
  | 'intro'
  | 'select_attacker'
  | 'select_target'
  | 'attack_roulette'
  | 'mash_attack'
  | 'player_anim'
  | 'enemy_attack'
  | 'catch_prompt'
  | 'ball_roulette'
  | 'catch_anim'
  | 'tag_dispense'
  | 'battle_end';

export interface TrainerSave {
  trainerName: string;
  trainerId: string;
  level: number;
  exp: number;
  /** 游戏币（野外战斗抓宠失败 +1，野外探草每次消耗 8） */
  coins: number;
  totalBattles: number;
  totalCatches: number;
  pityCounter: number;
  ownedTags: OwnedTag[];
  discoveredTagIds: string[];
  lastTeamTagIds: string[];
  /** 是否已看过开局赠送的 4★ + 3★ + 2★ 随机星盘弹窗 */
  starterClaimed?: boolean;
}

export interface DamageResult {
  damage: number;
  effectiveness: number;
  effectivenessLabel: '效果拔群!' | '效果不好...' | '普通';
  isCrit: boolean;
  gaugeGain: number;
}
