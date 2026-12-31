import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  computeLevelProgress,
  PlotState,
  QuestStatus,
  type FarmPlotDto,
  type GameStateSnapshotDto,
  type InventoryItemDto,
  type NpcRelationshipDto,
  type PlayerAnimalDto,
  type PlayerDto,
  type PlayerOrderDto,
  type PlayerQuestDto,
} from '@happy-valley/shared';
import { GAME_DATA, ITEMS_BY_ID, LEVELS } from '@happy-valley/game-data';
import {
  FarmPlot,
  NpcRelationship,
  Player,
  PlayerAnimal,
  PlayerItem,
  PlayerOrder,
  PlayerQuest,
  type FarmPlotDocument,
  type NpcRelationshipDocument,
  type PlayerAnimalDocument,
  type PlayerDocument,
  type PlayerItemDocument,
  type PlayerOrderDocument,
  type PlayerQuestDocument,
} from '../../database/schemas';

const FRIENDSHIP_LEVELS = [
  { level: 1, minPoints: 0, title: 'Quen biết' },
  { level: 2, minPoints: 30, title: 'Thân thiện' },
  { level: 3, minPoints: 80, title: 'Bạn tốt' },
  { level: 4, minPoints: 150, title: 'Tri kỷ' },
  { level: 5, minPoints: 250, title: 'Gia đình Happy Valley' },
] as const;

const TRACKED_NPCS = ['henry', 'mia', 'jack'] as const;

const ORDER_TITLES: Record<string, string[]> = {
  henry: [
    'Giỏ nông sản sáng cho Bác Henry',
    'Nguyên liệu nấu súp ấm cúng',
    'Dự trữ vụ mùa cùng Bác Henry',
  ],
  mia: [
    'Đơn hàng chợ sáng của Mia',
    'Quầy rau củ tươi Happy Valley',
    'Giỏ hàng gửi sang làng bên',
  ],
  jack: [
    'Bữa trưa nạp sức cho Thợ rèn Jack',
    'Đơn đặt riêng từ lò rèn cũ',
    'Tiếp tế cho buổi sửa lò rèn',
  ],
};

@Injectable()
export class GameStateService {
  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    @InjectModel(FarmPlot.name) private readonly farmPlotModel: Model<FarmPlotDocument>,
    @InjectModel(PlayerItem.name) private readonly playerItemModel: Model<PlayerItemDocument>,
    @InjectModel(PlayerQuest.name) private readonly playerQuestModel: Model<PlayerQuestDocument>,
    @InjectModel(PlayerAnimal.name)
    private readonly playerAnimalModel: Model<PlayerAnimalDocument>,
    @InjectModel(PlayerOrder.name)
    private readonly playerOrderModel: Model<PlayerOrderDocument>,
    @InjectModel(NpcRelationship.name)
    private readonly relationshipModel: Model<NpcRelationshipDocument>,
  ) {}

  toPlayerDto(doc: PlayerDocument): PlayerDto {
    const rawFlags = doc.worldState?.flags;
    const flags: Record<string, boolean> = {};
    if (rawFlags instanceof Map) {
      for (const [k, v] of rawFlags.entries()) {
        flags[k] = Boolean(v);
      }
    } else if (rawFlags && typeof rawFlags === 'object') {
      for (const [k, v] of Object.entries(rawFlags)) {
        flags[k] = Boolean(v);
      }
    }

    return {
      id: doc._id.toString(),
      username: doc.username,
      email: doc.email ?? null,
      isGuest: doc.isGuest,
      gold: doc.gold,
      xp: doc.xp,
      level: doc.level,
      worldState: {
        houseRepaired: Boolean(doc.worldState?.houseRepaired),
        barnBuilt: Boolean(doc.worldState?.barnBuilt),
        villageUnlocked: Boolean(doc.worldState?.villageUnlocked),
        marketRestored: Boolean(doc.worldState?.marketRestored),
        jackReturned: Boolean(doc.worldState?.jackReturned),
        unlockedZones: doc.worldState?.unlockedZones ?? ['farm'],
        flags,
      },
    };
  }

  toPlotDto(doc: FarmPlotDocument): FarmPlotDto {
    return {
      plotIndex: doc.plotIndex,
      x: doc.x,
      y: doc.y,
      state: doc.state,
      cropId: doc.cropId ?? null,
      plantedAt: doc.plantedAt ? doc.plantedAt.toISOString() : null,
      harvestableAt: doc.harvestableAt ? doc.harvestableAt.toISOString() : null,
    };
  }

  toQuestDto(doc: PlayerQuestDocument): PlayerQuestDto {
    const progress: Record<string, number> = {};
    if (doc.progress instanceof Map) {
      for (const [k, v] of doc.progress.entries()) {
        progress[k] = Number(v);
      }
    } else if (doc.progress && typeof doc.progress === 'object') {
      for (const [k, v] of Object.entries(doc.progress)) {
        progress[k] = Number(v);
      }
    }

    return {
      questId: doc.questId,
      chapterId: doc.chapterId,
      status: doc.status,
      progress,
      completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
      claimedAt: doc.claimedAt ? doc.claimedAt.toISOString() : null,
    };
  }

  toAnimalDto(doc: PlayerAnimalDocument): PlayerAnimalDto {
    return {
      slotIndex: doc.slotIndex,
      animalType: doc.animalType,
      state: doc.state,
      fedAt: doc.fedAt ? doc.fedAt.toISOString() : null,
      readyAt: doc.readyAt ? doc.readyAt.toISOString() : null,
    };
  }

  toOrderDto(doc: PlayerOrderDocument): PlayerOrderDto {
    return {
      slotIndex: doc.slotIndex,
      customerNpcId: doc.customerNpcId,
      title: doc.title,
      items: doc.items.map((item) => ({ itemId: item.itemId, quantity: item.quantity })),
      rewardGold: doc.rewardGold,
      rewardXp: doc.rewardXp,
      rewardFriendship: doc.rewardFriendship,
    };
  }

  toRelationshipDto(npcId: string, points: number): NpcRelationshipDto {
    let current: (typeof FRIENDSHIP_LEVELS)[number] = FRIENDSHIP_LEVELS[0];
    let next: (typeof FRIENDSHIP_LEVELS)[number] | null = null;

    for (let i = 0; i < FRIENDSHIP_LEVELS.length; i++) {
      if (points >= FRIENDSHIP_LEVELS[i].minPoints) {
        current = FRIENDSHIP_LEVELS[i];
        next = FRIENDSHIP_LEVELS[i + 1] ?? null;
      } else {
        break;
      }
    }

    return {
      npcId,
      points,
      level: current.level,
      title: current.title,
      nextLevelPoints: next ? next.minPoints : null,
    };
  }

  buildOrderTemplate(
    slotIndex: number,
    playerLevel: number,
    worldState: { barnBuilt?: boolean; jackReturned?: boolean } | undefined,
  ): Omit<PlayerOrderDto, 'slotIndex'> {
    const eligibleItems = GAME_DATA.items.filter((item) => {
      if (item.unlockLevel > playerLevel) return false;
      if (item.category === 'CROP') return true;
      if (item.category === 'ANIMAL_PRODUCT' && worldState?.barnBuilt) return true;
      return false;
    });

    const pool =
      eligibleItems.length > 0
        ? eligibleItems
        : GAME_DATA.items.filter((i) => i.id === 'wheat' || i.id === 'carrot');

    const pickCount = slotIndex === 0 ? 1 : Math.min(2, pool.length);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, pickCount);

    const items = picked.map((item) => {
      const qty =
        item.category === 'ANIMAL_PRODUCT'
          ? 1
          : Math.min(4, Math.max(1, 1 + Math.floor(Math.random() * 2)));
      return { itemId: item.id, quantity: qty };
    });

    const baseValue = items.reduce((sum, req) => {
      const unit = ITEMS_BY_ID.get(req.itemId)?.sellPrice ?? 20;
      return sum + unit * req.quantity;
    }, 0);

    const rewardGold = Math.max(30, Math.round(baseValue * 1.4));
    const rewardXp = Math.max(18, Math.round(baseValue * 0.45));

    const availableCustomers = worldState?.jackReturned
      ? ['henry', 'mia', 'jack']
      : ['henry', 'mia'];
    const customerNpcId =
      availableCustomers[Math.floor(Math.random() * availableCustomers.length)];
    const titles = ORDER_TITLES[customerNpcId] ?? ORDER_TITLES.mia;
    const title = titles[Math.floor(Math.random() * titles.length)];

    return {
      customerNpcId,
      title,
      items,
      rewardGold,
      rewardXp,
      rewardFriendship: 15,
    };
  }

  async ensurePlayerOrders(player: PlayerDocument): Promise<PlayerOrderDto[]> {
    const existing = await this.playerOrderModel
      .find({ playerId: player._id })
      .sort({ slotIndex: 1 });

    const existingSlots = new Set(existing.map((o) => o.slotIndex));
    for (let slotIndex = 0; slotIndex < 3; slotIndex++) {
      if (existingSlots.has(slotIndex)) continue;
      const tpl = this.buildOrderTemplate(slotIndex, player.level, player.worldState);
      await this.playerOrderModel.updateOne(
        { playerId: player._id, slotIndex },
        { $setOnInsert: { playerId: player._id, slotIndex, ...tpl } },
        { upsert: true },
      );
    }

    const finalDocs = await this.playerOrderModel
      .find({ playerId: player._id })
      .sort({ slotIndex: 1 });
    return finalDocs.map((doc) => this.toOrderDto(doc));
  }

  async getRelationships(playerId: Types.ObjectId): Promise<NpcRelationshipDto[]> {
    const docs = await this.relationshipModel.find({ playerId }).lean();
    const byNpc = new Map(docs.map((d) => [d.npcId, d.points]));
    return TRACKED_NPCS.map((npcId) => this.toRelationshipDto(npcId, byNpc.get(npcId) ?? 0));
  }

  async initializeNewPlayerState(playerId: Types.ObjectId): Promise<void> {
    const plots = Array.from({ length: 12 }, (_, plotIndex) => ({
      playerId,
      plotIndex,
      x: plotIndex % 4,
      y: Math.floor(plotIndex / 4),
      state: plotIndex < 5 ? PlotState.WEEDS : PlotState.EMPTY,
      cropId: null,
      plantedAt: null,
      harvestableAt: null,
    }));

    const starterOrders = [0, 1, 2].map((slotIndex) => ({
      playerId,
      slotIndex,
      ...this.buildOrderTemplate(slotIndex, 1, { barnBuilt: false, jackReturned: false }),
    }));

    await Promise.all([
      this.farmPlotModel.insertMany(plots),
      this.playerItemModel.create({
        playerId,
        itemId: 'seed_wheat',
        quantity: 6,
      }),
      this.playerQuestModel.create({
        playerId,
        questId: 'quest_001',
        chapterId: 'chapter_01',
        status: QuestStatus.ACTIVE,
        progress: {},
      }),
      this.playerOrderModel.insertMany(starterOrders),
    ]);
  }

  async grantXp(
    playerId: Types.ObjectId,
    xpGain: number,
  ): Promise<{ player: PlayerDocument; leveledUp: boolean }> {
    const updated = await this.playerModel.findByIdAndUpdate(
      playerId,
      { $inc: { xp: xpGain } },
      { new: true },
    );

    if (!updated) {
      throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
    }

    const computed = computeLevelProgress(updated.xp, LEVELS);
    let leveledUp = false;

    if (computed.level > updated.level) {
      leveledUp = true;
      const leveledDoc = await this.playerModel.findByIdAndUpdate(
        playerId,
        { $set: { level: computed.level } },
        { new: true },
      );
      if (leveledDoc) {
        return { player: leveledDoc, leveledUp };
      }
    }

    return { player: updated, leveledUp };
  }

  async getSnapshot(playerId: string): Promise<GameStateSnapshotDto> {
    const objectId = new Types.ObjectId(playerId);

    const player = await this.playerModel.findById(objectId);
    if (!player) {
      throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
    }

    const [plots, items, quests, animals, orders, relationships] = await Promise.all([
      this.farmPlotModel.find({ playerId: objectId }).sort({ plotIndex: 1 }),
      this.playerItemModel.find({ playerId: objectId, quantity: { $gt: 0 } }),
      this.playerQuestModel.find({ playerId: objectId }).sort({ createdAt: 1, questId: 1 }),
      this.playerAnimalModel.find({ playerId: objectId }).sort({ slotIndex: 1 }),
      this.ensurePlayerOrders(player),
      this.getRelationships(objectId),
    ]);

    const inventory: InventoryItemDto[] = items.map((item) => ({
      itemId: item.itemId,
      quantity: item.quantity,
    }));

    return {
      player: this.toPlayerDto(player),
      plots: plots.map((p) => this.toPlotDto(p)),
      inventory,
      quests: quests.map((q) => this.toQuestDto(q)),
      animals: animals.map((a) => this.toAnimalDto(a)),
      orders,
      relationships,
      serverTime: new Date().toISOString(),
    };
  }
}
