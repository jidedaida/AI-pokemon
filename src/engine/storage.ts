import { FOUR_STAR_TAGS, TAG_BY_ID, THREE_STAR_TAGS, TWO_STAR_TAGS } from '../data/tags';
import type { BallType, OwnedTag, TrainerSave } from '../types/game';

const STORAGE_KEY = 'mezastar_h5_save_v3';

function createSerialNo(rarity: number): string {
  const prefix = rarity >= 6 ? 'SS' : rarity === 5 ? 'ST' : 'PK';
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${rand}`;
}

export function createOwnedTag(tagId: string, rarity: number, ball: BallType): OwnedTag {
  return {
    instanceId: `${tagId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    tagId,
    obtainedAt: Date.now(),
    obtainedBall: ball,
    serialNo: createSerialNo(rarity),
  };
}

function pickRandomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * 开始游戏初始赠卡规则：
 * 必给 1 张随机 4★、1 张随机 3★、1 张随机 2★，具体宝可梦完全随机！
 */
export function createInitialSave(): TrainerSave {
  const fourStar = pickRandomItem(FOUR_STAR_TAGS);
  const threeStar = pickRandomItem(THREE_STAR_TAGS);
  const twoStar = pickRandomItem(TWO_STAR_TAGS);

  const starterDefs = [fourStar, threeStar, twoStar];
  const starters: OwnedTag[] = starterDefs.map((tag) =>
    createOwnedTag(tag.tagId, tag.rarity, tag.rarity >= 4 ? 'great-ball' : 'poke-ball')
  );

  const starterIds = starterDefs.map((t) => t.tagId);

  return {
    trainerName: '宝可梦训练家',
    trainerId: `PK-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`,
    level: 1,
    exp: 0,
    coins: 8, // 初始附赠 8 游戏币（恰好够体验 1 次野外探草，后续战斗抓宠失败 +1 游戏币）
    totalBattles: 0,
    totalCatches: starters.length,
    pityCounter: 0,
    ownedTags: starters,
    discoveredTagIds: [...starterIds],
    lastTeamTagIds: [...starterIds],
    starterClaimed: false,
  };
}

export function loadSave(): TrainerSave {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialSave();
      saveTrainer(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as TrainerSave;
    const validOwned = Array.isArray(parsed.ownedTags)
      ? parsed.ownedTags.filter((o) => Boolean(TAG_BY_ID[o.tagId]))
      : [];
    if (validOwned.length === 0) {
      const fresh = createInitialSave();
      saveTrainer(fresh);
      return fresh;
    }
    return {
      ...parsed,
      coins: typeof parsed.coins === 'number' ? parsed.coins : 8,
      ownedTags: validOwned,
      discoveredTagIds: (parsed.discoveredTagIds ?? []).filter((id) => Boolean(TAG_BY_ID[id])),
    };
  } catch {
    return createInitialSave();
  }
}

export function saveTrainer(save: TrainerSave): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage quota
  }
}
