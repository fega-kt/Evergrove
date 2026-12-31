import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  computeLevelProgress,
  GameplayEventType,
  PlotState,
  QuestStatus,
  type DailyQuestDto,
  type FarmPlotDto,
  type ForestStateDto,
  type GameplayEventPayload,
  type GameStateSnapshotDto,
  type InventoryItemDto,
  type MountainStateDto,
  type NpcRelationshipDto,
  type PlayerAnimalDto,
  type PlayerDto,
  type PlayerOrderDto,
  type PlayerQuestDto,
} from '@happy-valley/shared';
import {
  FOREST_SPOTS,
  GAME_DATA,
  ITEMS_BY_ID,
  LEVELS,
  MINE_NODES,
} from '@happy-valley/game-data';
import {
  FarmPlot,
  NpcRelationship,
  Player,
  PlayerAnimal,
  PlayerFeature,
  PlayerItem,
  PlayerOrder,
  PlayerQuest,
  type FarmPlotDocument,
  type NpcRelationshipDocument,
  type PlayerAnimalDocument,
  type PlayerDocument,
  type PlayerFeatureDocument,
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

const TRACKED_NPCS = ['henry', 'mia', 'jack', 'luna'] as const;

export const DAILY_QUEST_TEMPLATES: readonly {
  dailyId: string;
  title: string;
  type: GameplayEventType;
  targetQuantity: number;
  rewardGold: number;
  rewardXp: number;
}[] = [
  {
    dailyId: 'daily_harvest',
    title: 'Thu hoạch 5 nông sản bất kỳ',
    type: GameplayEventType.HARVEST,
    targetQuantity: 5,
    rewardGold: 120,
    rewardXp: 85,
  },
  {
    dailyId: 'daily_explore',
    title: 'Hái thảo mộc rừng 2 lần',
    type: GameplayEventType.FORAGE,
    targetQuantity: 2,
    rewardGold: 140,
    rewardXp: 95,
  },
  {
    dailyId: 'daily_trade',
    title: 'Giao 1 đơn hàng tại Bảng đơn Mia',
    type: GameplayEventType.DELIVER_ORDER,
    targetQuantity: 1,
    rewardGold: 160,
    rewardXp: 110,
  },
];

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
    'Tiếp tế cho tuyến thương mại núi Bắc',
  ],
  luna: [
    'Mẫu thực vật nghiên cứu cho Luna',
    'Giỏ nông sản & thảo mộc bìa rừng',
    'Đơn đặt riêng từ Sổ tay thực vật của Luna',
  ],
};

export function getTodayDateKey(now = new Date()): string {
  // Use UTC+7 (Vietnam local date) so daily reset feels natural
  const shifted = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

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
    @InjectModel(PlayerFeature.name)
    private readonly playerFeatureModel: Model<PlayerFeatureDocument>,
  ) {}

  async getEnabledFeatures(playerId: Types.ObjectId): Promise<string[]> {
    const now = new Date();
    const docs = await this.playerFeatureModel
      .find({
        playerId,
        enabled: true,
        $or: [
          { expiresAt: null },
          { expiresAt: { $exists: false } },
          { expiresAt: { $gt: now } },
        ],
      })
      .select({ featureKey: 1 })
      .lean();
    return docs.map((d) => d.featureKey);
  }

  async hasFeature(playerId: Types.ObjectId, featureKey: string): Promise<boolean> {
    const now = new Date();
    const doc = await this.playerFeatureModel
      .findOne({
        playerId,
        featureKey: featureKey.toUpperCase(),
        enabled: true,
        $or: [
          { expiresAt: null },
          { expiresAt: { $exists: false } },
          { expiresAt: { $gt: now } },
        ],
      })
      .select({ _id: 1 })
      .lean();
    return Boolean(doc);
  }

  async getFeatureRecord(playerId: Types.ObjectId, featureKey: string) {
    const now = new Date();
    return this.playerFeatureModel
      .findOne({
        playerId,
        featureKey: featureKey.toUpperCase(),
        enabled: true,
        $or: [
          { expiresAt: null },
          { expiresAt: { $exists: false } },
          { expiresAt: { $gt: now } },
        ],
      })
      .lean();
  }

  async updateFeatureConfig(
    playerId: Types.ObjectId,
    featureKey: string,
    config: Record<string, unknown>,
  ): Promise<void> {
    await this.playerFeatureModel.updateOne(
      { playerId, featureKey: featureKey.toUpperCase() },
      { $set: { config } },
    );
  }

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
      toolTier: doc.toolTier ?? 1,
      worldState: {
        houseRepaired: Boolean(doc.worldState?.houseRepaired),
        barnBuilt: Boolean(doc.worldState?.barnBuilt),
        villageUnlocked: Boolean(doc.worldState?.villageUnlocked),
        marketRestored: Boolean(doc.worldState?.marketRestored),
        jackReturned: Boolean(doc.worldState?.jackReturned),
        forestUnlocked: Boolean(doc.worldState?.forestUnlocked),
        bridgeRepaired: Boolean(doc.worldState?.bridgeRepaired),
        mountainUnlocked: Boolean(doc.worldState?.mountainUnlocked),
        forgeRestored: Boolean(doc.worldState?.forgeRestored),
        festivalHeld: Boolean(doc.worldState?.festivalHeld),
        unlockedZones: doc.worldState?.unlockedZones ?? ['farm'],
        flags,
      },
      discoveredItems: Array.isArray(doc.discoveredItems) ? doc.discoveredItems : [],
      placedDecorations: Array.isArray(doc.placedDecorations) ? doc.placedDecorations : [],
      claimedAchievements: Array.isArray(doc.claimedAchievements)
        ? doc.claimedAchievements
        : [],
      stats: {
        totalHarvests: doc.stats?.totalHarvests ?? 0,
        totalForages: doc.stats?.totalForages ?? 0,
        totalFishCaught: doc.stats?.totalFishCaught ?? 0,
        totalMines: doc.stats?.totalMines ?? 0,
        totalCrafts: doc.stats?.totalCrafts ?? 0,
        totalOrdersDelivered: doc.stats?.totalOrdersDelivered ?? 0,
        totalGiftsGiven: doc.stats?.totalGiftsGiven ?? 0,
      },
    };
  }

  private extractMapDate(
    rawMap: Map<string, Date> | Record<string, Date | string> | undefined,
    index: number,
  ): string | null {
    const key = String(index);
    let val: Date | string | undefined;
    if (rawMap instanceof Map) {
      val = rawMap.get(key);
    } else if (rawMap && typeof rawMap === 'object') {
      val = (rawMap as Record<string, Date | string>)[key];
    }
    if (!val) return null;
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  toForestStateDto(doc: PlayerDocument): ForestStateDto {
    return {
      spots: FOREST_SPOTS.map((spot) => ({
        spotIndex: spot.spotIndex,
        name: spot.name,
        readyAt: this.extractMapDate(doc.forestSpotReadyAt, spot.spotIndex),
      })),
      fishingReadyAt: doc.fishingReadyAt ? doc.fishingReadyAt.toISOString() : null,
    };
  }

  toMountainStateDto(doc: PlayerDocument): MountainStateDto {
    return {
      nodes: MINE_NODES.map((node) => ({
        nodeIndex: node.nodeIndex,
        name: node.name,
        readyAt: this.extractMapDate(doc.mineNodeReadyAt, node.nodeIndex),
      })),
    };
  }

  toDailyQuestsDto(doc: PlayerDocument, dateKey = getTodayDateKey()): DailyQuestDto[] {
    const isSameDay = doc.dailyDateKey === dateKey;
    const claimedSet = new Set(isSameDay ? (doc.dailyClaimedIds ?? []) : []);
    const getProg = (dailyId: string): number => {
      if (!isSameDay) return 0;
      const raw = doc.dailyProgress;
      if (raw instanceof Map) return Number(raw.get(dailyId) ?? 0);
      if (raw && typeof raw === 'object') {
        return Number((raw as Record<string, number>)[dailyId] ?? 0);
      }
      return 0;
    };

    return DAILY_QUEST_TEMPLATES.map((tpl) => ({
      dailyId: tpl.dailyId,
      dateKey,
      title: tpl.title,
      type: tpl.type,
      targetQuantity: tpl.targetQuantity,
      progress: Math.min(tpl.targetQuantity, getProg(tpl.dailyId)),
      rewardGold: tpl.rewardGold,
      rewardXp: tpl.rewardXp,
      claimed: claimedSet.has(tpl.dailyId),
    }));
  }

  async recordDiscovery(playerId: Types.ObjectId, itemId: string): Promise<boolean> {
    const res = await this.playerModel.updateOne(
      { _id: playerId, discoveredItems: { $ne: itemId } },
      { $addToSet: { discoveredItems: itemId } },
    );
    return res.modifiedCount > 0;
  }

  async recordGameplayStatsAndDaily(
    playerId: Types.ObjectId,
    events: GameplayEventPayload[],
  ): Promise<void> {
    if (events.length === 0) return;

    const statInc: Record<string, number> = {};
    const dailyInc: Record<string, number> = {};

    for (const evt of events) {
      if (evt.type === GameplayEventType.HARVEST) {
        statInc['stats.totalHarvests'] = (statInc['stats.totalHarvests'] ?? 0) + evt.quantity;
      } else if (evt.type === GameplayEventType.FORAGE) {
        statInc['stats.totalForages'] = (statInc['stats.totalForages'] ?? 0) + evt.quantity;
      } else if (evt.type === GameplayEventType.FISH) {
        statInc['stats.totalFishCaught'] = (statInc['stats.totalFishCaught'] ?? 0) + evt.quantity;
      } else if (evt.type === GameplayEventType.MINE) {
        statInc['stats.totalMines'] = (statInc['stats.totalMines'] ?? 0) + evt.quantity;
      } else if (evt.type === GameplayEventType.CRAFT) {
        statInc['stats.totalCrafts'] = (statInc['stats.totalCrafts'] ?? 0) + evt.quantity;
      } else if (evt.type === GameplayEventType.DELIVER_ORDER) {
        statInc['stats.totalOrdersDelivered'] =
          (statInc['stats.totalOrdersDelivered'] ?? 0) + evt.quantity;
      } else if (evt.type === GameplayEventType.GIFT_NPC) {
        statInc['stats.totalGiftsGiven'] = (statInc['stats.totalGiftsGiven'] ?? 0) + evt.quantity;
      }

      for (const tpl of DAILY_QUEST_TEMPLATES) {
        if (tpl.type === evt.type) {
          dailyInc[tpl.dailyId] = (dailyInc[tpl.dailyId] ?? 0) + evt.quantity;
        }
      }
    }

    const todayKey = getTodayDateKey();
    const player = await this.playerModel.findById(playerId);
    if (!player) return;

    // Reset daily fields if day rolled over
    if (player.dailyDateKey !== todayKey) {
      await this.playerModel.updateOne(
        { _id: playerId },
        {
          $set: {
            dailyDateKey: todayKey,
            dailyProgress: {},
            dailyClaimedIds: [],
          },
        },
      );
    }

    const incFields: Record<string, number> = { ...statInc };
    for (const [dailyId, qty] of Object.entries(dailyInc)) {
      incFields[`dailyProgress.${dailyId}`] = qty;
    }

    if (Object.keys(incFields).length > 0) {
      await this.playerModel.updateOne({ _id: playerId }, { $inc: incFields });
    }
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
    worldState:
      | {
          barnBuilt?: boolean;
          jackReturned?: boolean;
          forestUnlocked?: boolean;
          bridgeRepaired?: boolean;
          forgeRestored?: boolean;
        }
      | undefined,
  ): Omit<PlayerOrderDto, 'slotIndex'> {
    const eligibleItems = GAME_DATA.items.filter((item) => {
      if (item.unlockLevel > playerLevel) return false;
      if (item.category === 'CROP') return true;
      if (item.category === 'ANIMAL_PRODUCT' && worldState?.barnBuilt) return true;
      if (item.category === 'FORAGE' && worldState?.forestUnlocked) return true;
      if (item.category === 'FISH' && worldState?.bridgeRepaired) return true;
      if (item.category === 'CRAFTED' && worldState?.forgeRestored) return true;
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
        item.category === 'ANIMAL_PRODUCT' ||
        item.category === 'FORAGE' ||
        item.category === 'FISH' ||
        item.category === 'CRAFTED'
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

    const availableCustomers = ['henry', 'mia'];
    if (worldState?.jackReturned) availableCustomers.push('jack');
    if (worldState?.forestUnlocked) availableCustomers.push('luna');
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

    let player = await this.playerModel.findById(objectId);
    if (!player) {
      throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
    }

    const [plots, items, initialQuests, animals, orders, relationships, enabledFeatures] =
      await Promise.all([
        this.farmPlotModel.find({ playerId: objectId }).sort({ plotIndex: 1 }),
        this.playerItemModel.find({ playerId: objectId, quantity: { $gt: 0 } }),
        this.playerQuestModel.find({ playerId: objectId }).sort({ createdAt: 1, questId: 1 }),
        this.playerAnimalModel.find({ playerId: objectId }).sort({ slotIndex: 1 }),
        this.ensurePlayerOrders(player),
        this.getRelationships(objectId),
        this.getEnabledFeatures(objectId),
      ]);

    // Seamless chapter bridge migrations for existing saves
    let quests = initialQuests;
    const migrations: { claimedId: string; nextId: string; chapterId: string; flag: string; zone: string }[] = [
      { claimedId: 'quest_015', nextId: 'quest_016', chapterId: 'chapter_03', flag: 'forestUnlocked', zone: 'forest' },
      { claimedId: 'quest_020', nextId: 'quest_021', chapterId: 'chapter_04', flag: 'mountainUnlocked', zone: 'mountain' },
      { claimedId: 'quest_025', nextId: 'quest_026', chapterId: 'chapter_05', flag: 'festivalUnlocked', zone: 'festival' },
    ];
    let migratedQuests = false;
    for (const m of migrations) {
      const done = quests.some(
        (q) => q.questId === m.claimedId && q.status === QuestStatus.CLAIMED,
      );
      const hasNext = quests.some((q) => q.questId === m.nextId);
      if (done && !hasNext) {
        if (m.flag === 'forestUnlocked' || m.flag === 'mountainUnlocked') {
          const updated = await this.playerModel.findByIdAndUpdate(
            objectId,
            {
              $set: { [`worldState.${m.flag}`]: true },
              $addToSet: { 'worldState.unlockedZones': m.zone },
            },
            { new: true },
          );
          if (updated) player = updated;
        }
        await this.playerQuestModel.updateOne(
          { playerId: objectId, questId: m.nextId },
          {
            $setOnInsert: {
              playerId: objectId,
              questId: m.nextId,
              chapterId: m.chapterId,
              status: QuestStatus.ACTIVE,
              progress: {},
              completedAt: null,
              claimedAt: null,
            },
          },
          { upsert: true },
        );
        migratedQuests = true;
      }
    }
    if (migratedQuests) {
      quests = await this.playerQuestModel
        .find({ playerId: objectId })
        .sort({ createdAt: 1, questId: 1 });
    }

    const inventory: InventoryItemDto[] = items.map((item) => ({
      itemId: item.itemId,
      quantity: item.quantity,
    }));

    return {
      player: this.toPlayerDto(player),
      enabledFeatures,
      plots: plots.map((p) => this.toPlotDto(p)),
      inventory,
      quests: quests.map((q) => this.toQuestDto(q)),
      animals: animals.map((a) => this.toAnimalDto(a)),
      orders,
      relationships,
      forest: this.toForestStateDto(player),
      mountain: this.toMountainStateDto(player),
      dailyQuests: this.toDailyQuestsDto(player),
      serverTime: new Date().toISOString(),
    };
  }
}
