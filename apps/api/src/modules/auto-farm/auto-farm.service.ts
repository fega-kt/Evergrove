import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  AnimalState,
  DEFAULT_AUTO_FARM_CONFIG,
  FeatureKey,
  GameplayEventType,
  makeObjectiveKey,
  PlotState,
  QuestStatus,
  type AutoFarmActionCategory,
  type AutoFarmActionEntryDto,
  type AutoFarmConfigDto,
  type AutoFarmCropStrategy,
  type AutoFarmRunResponseDto,
  type GameStateSnapshotDto,
} from '@happy-valley/shared';
import {
  ANIMALS_BY_ID,
  BUILDINGS_BY_ID,
  CHARACTERS_BY_ID,
  CROPS_BY_ID,
  DECORATION_ITEM_IDS,
  GAME_DATA,
  ITEMS_BY_ID,
  QUESTS_BY_ID,
  TOOL_TIERS_BY_TIER,
  type CropDef,
} from '@happy-valley/game-data';
import { Player, type PlayerDocument } from '../../database/schemas';
import { FarmService } from '../farm/farm.service';
import { ForestService } from '../forest/forest.service';
import { GameStateService } from '../game/game-state.service';
import { LivestockService } from '../livestock/livestock.service';
import { MountainService } from '../mountain/mountain.service';
import { OrderService } from '../order/order.service';
import { RelationshipService } from '../relationship/relationship.service';
import { ShopService } from '../shop/shop.service';
import { DialogueService } from '../story/dialogue.service';
import { QuestEngineService } from '../story/quest-engine.service';
import { WorldService } from '../world/world.service';

const VALID_STRATEGIES: ReadonlySet<AutoFarmCropStrategy> = new Set([
  'QUEST_FIRST',
  'MAX_PROFIT',
  'MAX_XP',
  'FEED_ANIMALS',
  'FIXED',
]);

const SELLABLE_SURPLUS_CATEGORIES = new Set([
  'CROP',
  'ANIMAL_PRODUCT',
  'FORAGE',
  'FISH',
  'ORE',
  'CRAFTED',
]);

@Injectable()
export class AutoFarmService {
  private readonly inflightRuns = new Map<string, Promise<AutoFarmRunResponseDto>>();

  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    private readonly gameStateService: GameStateService,
    private readonly farmService: FarmService,
    private readonly shopService: ShopService,
    private readonly livestockService: LivestockService,
    private readonly orderService: OrderService,
    private readonly forestService: ForestService,
    private readonly mountainService: MountainService,
    private readonly worldService: WorldService,
    private readonly dialogueService: DialogueService,
    private readonly relationshipService: RelationshipService,
    private readonly questEngine: QuestEngineService,
  ) {}

  normalizeConfig(raw: unknown): AutoFarmConfigDto {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const rawMods =
      obj.enabledModules && typeof obj.enabledModules === 'object'
        ? (obj.enabledModules as Record<string, unknown>)
        : {};

    const strategy =
      typeof obj.cropStrategy === 'string' &&
      VALID_STRATEGIES.has(obj.cropStrategy as AutoFarmCropStrategy)
        ? (obj.cropStrategy as AutoFarmCropStrategy)
        : DEFAULT_AUTO_FARM_CONFIG.cropStrategy;

    const fixedCropId =
      typeof obj.fixedCropId === 'string' && CROPS_BY_ID.has(obj.fixedCropId)
        ? obj.fixedCropId
        : DEFAULT_AUTO_FARM_CONFIG.fixedCropId;

    const rawReserve = Number(obj.minGoldReserve);
    const minGoldReserve = Number.isFinite(rawReserve)
      ? Math.max(0, Math.min(50_000, Math.round(rawReserve)))
      : DEFAULT_AUTO_FARM_CONFIG.minGoldReserve;

    const rawKeep = Number(obj.keepStockPerItem);
    const keepStockPerItem = Number.isFinite(rawKeep)
      ? Math.max(0, Math.min(99, Math.round(rawKeep)))
      : DEFAULT_AUTO_FARM_CONFIG.keepStockPerItem;

    const rawInterval = Number(obj.intervalSec);
    const intervalSec: 3 | 5 | 10 =
      rawInterval === 3 || rawInterval === 5 || rawInterval === 10
        ? rawInterval
        : DEFAULT_AUTO_FARM_CONFIG.intervalSec;

    return {
      enabledModules: {
        farm:
          typeof rawMods.farm === 'boolean'
            ? rawMods.farm
            : DEFAULT_AUTO_FARM_CONFIG.enabledModules.farm,
        livestock:
          typeof rawMods.livestock === 'boolean'
            ? rawMods.livestock
            : DEFAULT_AUTO_FARM_CONFIG.enabledModules.livestock,
        forest:
          typeof rawMods.forest === 'boolean'
            ? rawMods.forest
            : DEFAULT_AUTO_FARM_CONFIG.enabledModules.forest,
        mountain:
          typeof rawMods.mountain === 'boolean'
            ? rawMods.mountain
            : DEFAULT_AUTO_FARM_CONFIG.enabledModules.mountain,
        orders:
          typeof rawMods.orders === 'boolean'
            ? rawMods.orders
            : DEFAULT_AUTO_FARM_CONFIG.enabledModules.orders,
        craft:
          typeof rawMods.craft === 'boolean'
            ? rawMods.craft
            : DEFAULT_AUTO_FARM_CONFIG.enabledModules.craft,
        claimRewards:
          typeof rawMods.claimRewards === 'boolean'
            ? rawMods.claimRewards
            : DEFAULT_AUTO_FARM_CONFIG.enabledModules.claimRewards,
        upgrades:
          typeof rawMods.upgrades === 'boolean'
            ? rawMods.upgrades
            : DEFAULT_AUTO_FARM_CONFIG.enabledModules.upgrades,
        buyAnimals:
          typeof rawMods.buyAnimals === 'boolean'
            ? rawMods.buyAnimals
            : DEFAULT_AUTO_FARM_CONFIG.enabledModules.buyAnimals,
        socialQuests:
          typeof rawMods.socialQuests === 'boolean'
            ? rawMods.socialQuests
            : DEFAULT_AUTO_FARM_CONFIG.enabledModules.socialQuests,
      },
      cropStrategy: strategy,
      fixedCropId,
      autoBuySeeds:
        typeof obj.autoBuySeeds === 'boolean'
          ? obj.autoBuySeeds
          : DEFAULT_AUTO_FARM_CONFIG.autoBuySeeds,
      minGoldReserve,
      autoSellSurplus:
        typeof obj.autoSellSurplus === 'boolean'
          ? obj.autoSellSurplus
          : DEFAULT_AUTO_FARM_CONFIG.autoSellSurplus,
      keepStockPerItem,
      autoRefreshStuckOrders:
        typeof obj.autoRefreshStuckOrders === 'boolean'
          ? obj.autoRefreshStuckOrders
          : DEFAULT_AUTO_FARM_CONFIG.autoRefreshStuckOrders,
      intervalSec,
    };
  }

  async getConfig(playerId: string): Promise<AutoFarmConfigDto> {
    const playerObjectId = new Types.ObjectId(playerId);
    const feature = await this.gameStateService.getFeatureRecord(
      playerObjectId,
      FeatureKey.AUTO_FARM,
    );
    if (!feature) {
      throw new ForbiddenException(
        'Tính năng Auto-Cày chỉ dành cho tài khoản được cấp quyền trong bảng player_features.',
      );
    }
    return this.normalizeConfig(feature.config);
  }

  async saveConfig(
    playerId: string,
    patch: Partial<AutoFarmConfigDto>,
  ): Promise<AutoFarmConfigDto> {
    const playerObjectId = new Types.ObjectId(playerId);
    const feature = await this.gameStateService.getFeatureRecord(
      playerObjectId,
      FeatureKey.AUTO_FARM,
    );
    if (!feature) {
      throw new ForbiddenException(
        'Tính năng Auto-Cày chỉ dành cho tài khoản được cấp quyền trong bảng player_features.',
      );
    }

    const current = this.normalizeConfig(feature.config);
    const merged = this.normalizeConfig({
      ...current,
      ...patch,
      enabledModules: {
        ...current.enabledModules,
        ...(patch.enabledModules ?? {}),
      },
    });

    await this.gameStateService.updateFeatureConfig(
      playerObjectId,
      FeatureKey.AUTO_FARM,
      merged as unknown as Record<string, unknown>,
    );
    return merged;
  }

  runCycle(
    playerId: string,
    preferredCropId?: string,
  ): Promise<AutoFarmRunResponseDto> {
    const existing = this.inflightRuns.get(playerId);
    if (existing) return existing;

    const promise = this.runCycleInternal(playerId, preferredCropId).finally(() => {
      this.inflightRuns.delete(playerId);
    });
    this.inflightRuns.set(playerId, promise);
    return promise;
  }

  private pickBestCrop(
    playerLevel: number,
    mode: 'MAX_PROFIT' | 'MAX_XP',
    availableGold: number,
    ownedMap: Map<string, number>,
  ): CropDef {
    const unlocked = GAME_DATA.crops.filter((c) => c.unlockLevel <= playerLevel);
    const pool = unlocked.length > 0 ? unlocked : [GAME_DATA.crops[0]];

    const scored = pool.map((crop) => {
      const seedPrice = ITEMS_BY_ID.get(crop.seedItemId)?.buyPrice ?? 10;
      const sellPrice = ITEMS_BY_ID.get(crop.harvestItemId)?.sellPrice ?? 20;
      const hasSeed = (ownedMap.get(crop.seedItemId) ?? 0) > 0;
      const canBuy = availableGold >= seedPrice;
      const rate =
        mode === 'MAX_XP'
          ? crop.xpReward / crop.growthDurationSec
          : (sellPrice - seedPrice) / crop.growthDurationSec;
      return { crop, rate, playable: hasSeed || canBuy };
    });

    const playable = scored.filter((s) => s.playable);
    const candidates = playable.length > 0 ? playable : scored;
    candidates.sort((a, b) => b.rate - a.rate);
    return candidates[0].crop;
  }

  private buildProtectedStockMap(
    snapshot: GameStateSnapshotDto,
    baseKeep: number,
  ): Map<string, number> {
    const protectedMap = new Map<string, number>();
    const bump = (itemId: string, qty: number) => {
      protectedMap.set(itemId, Math.max(protectedMap.get(itemId) ?? 0, qty));
    };

    for (const item of snapshot.inventory) {
      bump(item.itemId, baseKeep);
    }

    // Protect items needed for active quest COLLECT / CRAFT objectives
    for (const q of snapshot.quests) {
      if (q.status !== QuestStatus.ACTIVE) continue;
      const def = QUESTS_BY_ID.get(q.questId);
      if (!def) continue;
      for (const obj of def.objectives) {
        if (obj.type === GameplayEventType.COLLECT && obj.targetId) {
          bump(obj.targetId, obj.quantity);
        }
        if (obj.type === GameplayEventType.CRAFT && obj.targetId) {
          const recipe = GAME_DATA.recipes.find((r) => r.outputItemId === obj.targetId);
          if (recipe) {
            const key = makeObjectiveKey(obj.type, obj.targetId);
            const rem = Math.max(0, obj.quantity - (q.progress[key] ?? 0));
            for (const ing of recipe.ingredients) {
              bump(ing.itemId, baseKeep + ing.quantity * rem);
            }
          }
        }
      }
    }

    // Protect items needed for currently displayed Mia orders
    for (const order of snapshot.orders) {
      for (const req of order.items) {
        bump(req.itemId, Math.max(baseKeep, req.quantity));
      }
    }

    // Protect animal feed for owned livestock
    for (const animal of snapshot.animals) {
      const def = ANIMALS_BY_ID.get(animal.animalType);
      if (def) {
        bump(def.feedItemId, Math.max(baseKeep, 4));
      }
    }

    // Protect materials/items for next unrepaired buildings at player's level
    for (const b of GAME_DATA.buildings) {
      if (!snapshot.player.worldState[b.worldFlagKey] && b.requiredLevel <= snapshot.player.level + 1) {
        for (const cost of b.costItems) {
          bump(cost.itemId, Math.max(baseKeep, cost.quantity));
        }
      }
    }

    return protectedMap;
  }

  private computeNextDueInSec(
    snapshot: GameStateSnapshotDto,
    config: AutoFarmConfigDto,
    nowMs: number,
  ): number | null {
    const timestamps: number[] = [];

    if (config.enabledModules.farm) {
      for (const p of snapshot.plots) {
        if (p.state === PlotState.GROWING && p.harvestableAt) {
          timestamps.push(Date.parse(p.harvestableAt));
        }
      }
    }
    if (config.enabledModules.livestock) {
      for (const a of snapshot.animals) {
        if (a.state === AnimalState.PRODUCING && a.readyAt) {
          timestamps.push(Date.parse(a.readyAt));
        }
      }
    }
    if (
      config.enabledModules.forest &&
      (snapshot.player.worldState.forestUnlocked ||
        snapshot.player.worldState.bridgeRepaired ||
        snapshot.player.level >= 5)
    ) {
      for (const s of snapshot.forest.spots) {
        if (s.readyAt) timestamps.push(Date.parse(s.readyAt));
      }
      if (snapshot.player.worldState.bridgeRepaired && snapshot.forest.fishingReadyAt) {
        timestamps.push(Date.parse(snapshot.forest.fishingReadyAt));
      }
    }
    if (
      config.enabledModules.mountain &&
      (snapshot.player.worldState.mountainUnlocked ||
        snapshot.player.worldState.forgeRestored ||
        snapshot.player.level >= 6)
    ) {
      for (const n of snapshot.mountain.nodes) {
        if (n.readyAt) timestamps.push(Date.parse(n.readyAt));
      }
    }

    const future = timestamps.filter((t) => Number.isFinite(t) && t > nowMs);
    if (future.length === 0) return null;
    const earliest = Math.min(...future);
    return Math.max(1, Math.ceil((earliest - nowMs) / 1000));
  }

  private async claimEligibleRewards(
    playerId: string,
    snapshot: GameStateSnapshotDto,
    log: (category: AutoFarmActionCategory, message: string) => void,
  ): Promise<void> {
    // 1. Story & Side quests
    for (const q of snapshot.quests) {
      if (q.status === QuestStatus.COMPLETED) {
        try {
          await this.questEngine.claimQuest(playerId, q.questId);
          const def = QUESTS_BY_ID.get(q.questId);
          log('QUEST', `Nhận thưởng ${def?.code ?? q.questId}`);
        } catch {
          // ignore
        }
      }
    }

    // 2. Daily quests
    for (const daily of snapshot.dailyQuests) {
      if (!daily.claimed && daily.progress >= daily.targetQuantity) {
        try {
          await this.mountainService.claimDailyQuest(playerId, daily.dailyId);
          log('QUEST', `Nhận Nhiệm vụ ngày: ${daily.title}`);
        } catch {
          // ignore
        }
      }
    }

    // 3. Achievements
    const claimedAch = new Set(snapshot.player.claimedAchievements ?? []);
    for (const ach of GAME_DATA.achievements) {
      if (claimedAch.has(ach.id)) continue;
      const val = (() => {
        switch (ach.metric) {
          case 'totalHarvests':
            return snapshot.player.stats.totalHarvests;
          case 'totalForages':
            return snapshot.player.stats.totalForages;
          case 'totalFishCaught':
            return snapshot.player.stats.totalFishCaught;
          case 'totalMines':
            return snapshot.player.stats.totalMines;
          case 'totalCrafts':
            return snapshot.player.stats.totalCrafts;
          case 'totalOrdersDelivered':
            return snapshot.player.stats.totalOrdersDelivered;
          case 'discoveredCount':
            return snapshot.player.discoveredItems.length;
          case 'decorationsPlaced':
            return snapshot.player.placedDecorations.length;
          case 'festivalHeld':
            return snapshot.player.worldState.festivalHeld ? 1 : 0;
        }
      })();
      if (val >= ach.target) {
        try {
          await this.mountainService.claimAchievement(playerId, ach.id);
          log('QUEST', `Nhận thành tựu: ${ach.title}`);
        } catch {
          // ignore
        }
      }
    }
  }

  private async runCycleInternal(
    playerId: string,
    preferredCropId?: string,
  ): Promise<AutoFarmRunResponseDto> {
    const playerObjectId = new Types.ObjectId(playerId);
    const [playerDoc, feature] = await Promise.all([
      this.playerModel.findById(playerObjectId),
      this.gameStateService.getFeatureRecord(playerObjectId, FeatureKey.AUTO_FARM),
    ]);
    if (!playerDoc) {
      throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
    }
    if (!feature) {
      throw new ForbiddenException(
        'Tính năng Auto-Cày chỉ dành cho các tài khoản được cấp quyền trong bảng player_features.',
      );
    }

    const config = this.normalizeConfig(feature.config);
    const actionEntries: AutoFarmActionEntryDto[] = [];
    const affectedPlots = new Set<number>();
    const log = (category: AutoFarmActionCategory, message: string) => {
      actionEntries.push({ category, message });
    };

    const nowMs = Date.now();
    let snapshot = await this.gameStateService.getSnapshot(playerId);
    const initialGold = snapshot.player.gold;
    const initialXp = snapshot.player.xp;

    // 1. Claim completed quests, dailies & achievements
    if (config.enabledModules.claimRewards) {
      await this.claimEligibleRewards(playerId, snapshot, log);
    }

    // 2. Harvest ripe plots & clear weeds
    if (config.enabledModules.farm) {
      let harvestedCount = 0;
      for (const plot of snapshot.plots) {
        if (
          plot.state === PlotState.GROWING &&
          plot.harvestableAt &&
          Date.parse(plot.harvestableAt) <= nowMs
        ) {
          try {
            await this.farmService.harvestPlot(playerId, plot.plotIndex);
            affectedPlots.add(plot.plotIndex);
            harvestedCount++;
          } catch {
            // ignore
          }
        }
      }
      if (harvestedCount > 0) log('FARM', `Thu hoạch ${harvestedCount} ô đất`);

      let clearedCount = 0;
      for (const plot of snapshot.plots) {
        if (plot.state === PlotState.WEEDS && clearedCount < 5) {
          try {
            await this.farmService.clearPlot(playerId, plot.plotIndex);
            affectedPlots.add(plot.plotIndex);
            clearedCount++;
          } catch {
            // ignore
          }
        }
      }
      if (clearedCount > 0) log('FARM', `Dọn sạch ${clearedCount} ô cỏ dại`);
    }

    // 3. Livestock collect & feed
    if (config.enabledModules.livestock && snapshot.animals.length > 0) {
      let animalCollected = 0;
      let animalFed = 0;
      const invMap = new Map(snapshot.inventory.map((i) => [i.itemId, i.quantity]));
      for (const animal of snapshot.animals) {
        if (
          animal.state === AnimalState.PRODUCING &&
          animal.readyAt &&
          Date.parse(animal.readyAt) <= nowMs
        ) {
          try {
            await this.livestockService.collectProduct(playerId, animal.slotIndex);
            animalCollected++;
          } catch {
            // ignore
          }
        } else if (animal.state === AnimalState.HUNGRY) {
          const def = ANIMALS_BY_ID.get(animal.animalType);
          const ownedFeed = invMap.get(def?.feedItemId ?? '') ?? 0;
          if (def && ownedFeed >= def.feedQuantity) {
            try {
              await this.livestockService.feedAnimal(playerId, animal.slotIndex);
              invMap.set(def.feedItemId, ownedFeed - def.feedQuantity);
              animalFed++;
            } catch {
              // ignore
            }
          }
        }
      }
      if (animalCollected > 0) log('LIVESTOCK', `Thu ${animalCollected} sản phẩm chuồng`);
      if (animalFed > 0) log('LIVESTOCK', `Cho ăn ${animalFed} vật nuôi`);
    }

    // 4. Eastern Forest forage & fishing
    if (config.enabledModules.forest) {
      const forestUnlocked =
        snapshot.player.worldState.forestUnlocked ||
        snapshot.player.worldState.bridgeRepaired ||
        snapshot.player.level >= 5;
      if (forestUnlocked) {
        let foraged = 0;
        for (const spot of snapshot.forest.spots) {
          if (!spot.readyAt || Date.parse(spot.readyAt) <= nowMs) {
            try {
              await this.forestService.forageSpot(playerId, spot.spotIndex);
              foraged++;
            } catch {
              // ignore
            }
          }
        }
        if (foraged > 0) log('FOREST', `Hái ${foraged} thảo mộc rừng`);

        if (
          snapshot.player.worldState.bridgeRepaired &&
          (!snapshot.forest.fishingReadyAt ||
            Date.parse(snapshot.forest.fishingReadyAt) <= nowMs)
        ) {
          try {
            await this.forestService.fishAtLake(playerId);
            log('FOREST', 'Câu 1 cá tại Hồ rừng');
          } catch {
            // ignore
          }
        }
      }
    }

    // 5. Northern Mountain mining
    if (config.enabledModules.mountain) {
      const mountainUnlocked =
        snapshot.player.worldState.mountainUnlocked ||
        snapshot.player.worldState.forgeRestored ||
        snapshot.player.level >= 6;
      if (mountainUnlocked) {
        let mined = 0;
        for (const node of snapshot.mountain.nodes) {
          if (!node.readyAt || Date.parse(node.readyAt) <= nowMs) {
            try {
              await this.mountainService.mineNode(playerId, node.nodeIndex);
              mined++;
            } catch {
              // ignore
            }
          }
        }
        if (mined > 0) log('MINE', `Khai thác ${mined} mạch quặng phía Bắc`);
      }
    }

    // Refresh once after gathering/harvesting before craft, orders, economy & planting
    snapshot = await this.gameStateService.getSnapshot(playerId);
    const ownedMap = new Map(snapshot.inventory.map((i) => [i.itemId, i.quantity]));

    // 6. Quest-driven crafting
    if (config.enabledModules.craft) {
      let craftedCount = 0;
      for (const q of snapshot.quests) {
        if (q.status !== QuestStatus.ACTIVE) continue;
        const def = QUESTS_BY_ID.get(q.questId);
        if (!def) continue;
        for (const obj of def.objectives) {
          if (obj.type !== GameplayEventType.CRAFT) continue;
          const key = makeObjectiveKey(obj.type, obj.targetId);
          let rem = Math.max(0, obj.quantity - (q.progress[key] ?? 0));
          if (rem <= 0) continue;

          const matchingRecipes = obj.targetId
            ? GAME_DATA.recipes.filter((r) => r.outputItemId === obj.targetId)
            : GAME_DATA.recipes;

          for (const recipe of matchingRecipes) {
            if (rem <= 0) break;
            if (recipe.requiredLevel > snapshot.player.level) continue;
            if (recipe.requiresForge && !snapshot.player.worldState.forgeRestored) continue;

            while (
              rem > 0 &&
              recipe.ingredients.every((ing) => (ownedMap.get(ing.itemId) ?? 0) >= ing.quantity)
            ) {
              try {
                await this.mountainService.craftRecipe(playerId, recipe.id);
                for (const ing of recipe.ingredients) {
                  ownedMap.set(ing.itemId, (ownedMap.get(ing.itemId) ?? 0) - ing.quantity);
                }
                ownedMap.set(
                  recipe.outputItemId,
                  (ownedMap.get(recipe.outputItemId) ?? 0) + recipe.outputQuantity,
                );
                rem--;
                craftedCount++;
              } catch {
                break;
              }
            }
          }
        }
      }
      if (craftedCount > 0) log('CRAFT', `Chế tác ${craftedCount} sản phẩm theo nhiệm vụ`);
    }

    // 7. Deliver ready orders & optionally refresh stuck orders
    if (config.enabledModules.orders) {
      let ordersDelivered = 0;
      let ordersRefreshed = 0;
      for (const order of snapshot.orders) {
        const canDeliver = order.items.every(
          (req) => (ownedMap.get(req.itemId) ?? 0) >= req.quantity,
        );
        if (canDeliver) {
          try {
            await this.orderService.deliverOrder(playerId, order.slotIndex);
            for (const req of order.items) {
              ownedMap.set(req.itemId, (ownedMap.get(req.itemId) ?? 0) - req.quantity);
            }
            ordersDelivered++;
          } catch {
            // ignore
          }
        } else if (config.autoRefreshStuckOrders) {
          const isStuck = order.items.some((req) => {
            const def = ITEMS_BY_ID.get(req.itemId);
            if (!def) return true;
            if (def.unlockLevel > snapshot.player.level) return true;
            if (def.category === 'ANIMAL_PRODUCT' && !snapshot.player.worldState.barnBuilt) {
              return true;
            }
            if (def.category === 'FISH' && !snapshot.player.worldState.bridgeRepaired) {
              return true;
            }
            if (def.category === 'CRAFTED' && !snapshot.player.worldState.forgeRestored) {
              return true;
            }
            return false;
          });
          if (isStuck) {
            try {
              await this.orderService.refreshOrder(playerId, order.slotIndex);
              ordersRefreshed++;
            } catch {
              // ignore
            }
          }
        }
      }
      if (ordersDelivered > 0) log('ORDER', `Giao ${ordersDelivered} đơn hàng`);
      if (ordersRefreshed > 0) log('ORDER', `Làm mới ${ordersRefreshed} đơn khó`);
    }

    // 8. Smart economy: Quest SELL/BUY helpers & auto-sell surplus
    let currentGold = snapshot.player.gold;
    const protectedMap = this.buildProtectedStockMap(snapshot, config.keepStockPerItem);

    // 8a. Handle active quest SELL objectives (always respect materials/seeds)
    let questSoldCount = 0;
    for (const q of snapshot.quests) {
      if (q.status !== QuestStatus.ACTIVE) continue;
      const def = QUESTS_BY_ID.get(q.questId);
      if (!def) continue;
      for (const obj of def.objectives) {
        if (obj.type !== GameplayEventType.SELL) continue;
        const key = makeObjectiveKey(obj.type, obj.targetId);
        let rem = Math.max(0, obj.quantity - (q.progress[key] ?? 0));
        if (rem <= 0) continue;

        for (const [itemId, owned] of ownedMap.entries()) {
          if (rem <= 0 || owned <= 0) continue;
          const itemDef = ITEMS_BY_ID.get(itemId);
          if (!itemDef || itemDef.sellPrice === null) continue;
          if (!SELLABLE_SURPLUS_CATEGORIES.has(itemDef.category)) continue;
          if (obj.targetId && obj.targetId !== '*' && obj.targetId !== 'any_crop' && obj.targetId !== itemId) {
            continue;
          }
          if (obj.targetId === 'any_crop' && itemDef.category !== 'CROP') continue;

          const sellQty = Math.min(rem, owned);
          try {
            const res = await this.shopService.sellItem(playerId, itemId, sellQty);
            currentGold = res.player.gold;
            ownedMap.set(itemId, owned - sellQty);
            rem -= sellQty;
            questSoldCount += sellQty;
          } catch {
            // ignore
          }
        }
      }
    }
    if (questSoldCount > 0) log('SHOP', `Bán ${questSoldCount} sản phẩm cho nhiệm vụ`);

    // 8b. Auto-sell surplus above protected stock
    if (config.autoSellSurplus) {
      let surplusSoldItems = 0;
      let surplusGold = 0;
      for (const [itemId, owned] of ownedMap.entries()) {
        const itemDef = ITEMS_BY_ID.get(itemId);
        if (!itemDef || itemDef.sellPrice === null) continue;
        if (!SELLABLE_SURPLUS_CATEGORIES.has(itemDef.category)) continue;
        const keep = protectedMap.get(itemId) ?? config.keepStockPerItem;
        const excess = owned - keep;
        if (excess <= 0) continue;
        try {
          const res = await this.shopService.sellItem(playerId, itemId, excess);
          currentGold = res.player.gold;
          ownedMap.set(itemId, owned - excess);
          surplusSoldItems += excess;
          surplusGold += res.totalGold;
        } catch {
          // ignore
        }
      }
      if (surplusSoldItems > 0) {
        log('SHOP', `Bán dư ${surplusSoldItems} món (+${surplusGold}G)`);
      }
    }

    // 8c. Handle active quest BUY objectives (e.g. Q006) safely above gold reserve
    if (config.autoBuySeeds) {
      for (const q of snapshot.quests) {
        if (q.status !== QuestStatus.ACTIVE) continue;
        const def = QUESTS_BY_ID.get(q.questId);
        if (!def) continue;
        for (const obj of def.objectives) {
          if (obj.type !== GameplayEventType.BUY) continue;
          const key = makeObjectiveKey(obj.type, obj.targetId);
          const rem = Math.max(0, obj.quantity - (q.progress[key] ?? 0));
          if (rem <= 0) continue;
          const targetItemId =
            obj.targetId && obj.targetId !== '*' ? obj.targetId : 'seed_wheat';
          const itemDef = ITEMS_BY_ID.get(targetItemId);
          if (!itemDef?.buyPrice || itemDef.unlockLevel > snapshot.player.level) continue;
          const spendable = Math.max(0, currentGold - config.minGoldReserve);
          const buyQty = Math.min(rem, Math.floor(spendable / itemDef.buyPrice));
          if (buyQty > 0) {
            try {
              const res = await this.shopService.buyItem(playerId, targetItemId, buyQty);
              currentGold = res.player.gold;
              ownedMap.set(targetItemId, (ownedMap.get(targetItemId) ?? 0) + buyQty);
              log('SHOP', `Mua ${buyQty} ${itemDef.name} cho nhiệm vụ`);
            } catch {
              // ignore
            }
          }
        }
      }
    }

    // 9. Smart Multi-Crop Allocation & Planting
    if (config.enabledModules.farm) {
      const emptyPlots = snapshot.plots.filter((p) => p.state === PlotState.EMPTY);
      if (emptyPlots.length > 0) {
        const playerLevel = snapshot.player.level;
        const growingByCrop = new Map<string, number>();
        for (const p of snapshot.plots) {
          if (p.state === PlotState.GROWING && p.cropId) {
            growingByCrop.set(p.cropId, (growingByCrop.get(p.cropId) ?? 0) + 1);
          }
        }

        // Build per-plot crop allocation queue
        const cropPlan: CropDef[] = [];
        const reserveCropSlots = (cropId: string, count: number) => {
          const def = CROPS_BY_ID.get(cropId);
          if (!def || def.unlockLevel > playerLevel) return;
          for (let i = 0; i < count && cropPlan.length < emptyPlots.length; i++) {
            cropPlan.push(def);
          }
        };

        if (config.cropStrategy === 'QUEST_FIRST') {
          for (const q of snapshot.quests) {
            if (q.status !== QuestStatus.ACTIVE) continue;
            const def = QUESTS_BY_ID.get(q.questId);
            if (!def) continue;
            for (const obj of def.objectives) {
              if (
                (obj.type === GameplayEventType.HARVEST ||
                  obj.type === GameplayEventType.PLANT) &&
                obj.targetId &&
                CROPS_BY_ID.has(obj.targetId)
              ) {
                const key = makeObjectiveKey(obj.type, obj.targetId);
                const remaining = Math.max(0, obj.quantity - (q.progress[key] ?? 0));
                const alreadyGrowing =
                  obj.type === GameplayEventType.HARVEST
                    ? (growingByCrop.get(obj.targetId) ?? 0)
                    : 0;
                const deficit = Math.max(0, remaining - alreadyGrowing);
                if (deficit > 0) {
                  reserveCropSlots(obj.targetId, deficit);
                }
              }
            }
          }
        } else if (config.cropStrategy === 'FEED_ANIMALS') {
          const chickens = snapshot.animals.filter((a) => a.animalType === 'chicken').length;
          const cows = snapshot.animals.filter((a) => a.animalType === 'cow').length;
          if (chickens > 0) {
            const needWheat = Math.max(
              0,
              config.keepStockPerItem +
                chickens * 2 -
                (ownedMap.get('wheat') ?? 0) -
                (growingByCrop.get('wheat') ?? 0),
            );
            reserveCropSlots('wheat', needWheat);
          }
          if (cows > 0) {
            const needCarrot = Math.max(
              0,
              config.keepStockPerItem +
                cows * 2 -
                (ownedMap.get('carrot') ?? 0) -
                (growingByCrop.get('carrot') ?? 0),
            );
            reserveCropSlots('carrot', needCarrot);
          }
        } else if (config.cropStrategy === 'FIXED') {
          const targetId = CROPS_BY_ID.has(config.fixedCropId)
            ? config.fixedCropId
            : (preferredCropId ?? 'wheat');
          const targetDef = CROPS_BY_ID.get(targetId);
          if (targetDef && targetDef.unlockLevel <= playerLevel) {
            reserveCropSlots(targetDef.id, emptyPlots.length);
          }
        }

        // Fill remaining empty slots according to strategy
        const spendableEstimate = Math.max(0, currentGold - config.minGoldReserve);
        const fallbackMode: 'MAX_PROFIT' | 'MAX_XP' =
          config.cropStrategy === 'MAX_XP' ? 'MAX_XP' : 'MAX_PROFIT';
        const fallbackCrop = this.pickBestCrop(
          playerLevel,
          fallbackMode,
          spendableEstimate > 0 ? spendableEstimate : currentGold,
          ownedMap,
        );
        while (cropPlan.length < emptyPlots.length) {
          cropPlan.push(fallbackCrop);
        }

        // Group needed seeds & auto-buy respecting gold reserve
        const totalFarmEmpty = emptyPlots.length === snapshot.plots.length;
        const neededByCrop = new Map<string, number>();
        for (const crop of cropPlan) {
          neededByCrop.set(crop.id, (neededByCrop.get(crop.id) ?? 0) + 1);
        }

        if (config.autoBuySeeds) {
          for (const [cropId, wantedQty] of neededByCrop.entries()) {
            const crop = CROPS_BY_ID.get(cropId);
            if (!crop) continue;
            const seedDef = ITEMS_BY_ID.get(crop.seedItemId);
            if (!seedDef?.buyPrice) continue;
            const ownedSeeds = ownedMap.get(crop.seedItemId) ?? 0;
            const missing = Math.max(0, wantedQty - ownedSeeds);
            if (missing <= 0) continue;

            let spendable = Math.max(0, currentGold - config.minGoldReserve);
            // Safety valve: if entire farm is empty & 0 seeds, allow buying cheap seeds so farm doesn't stall
            if (spendable < seedDef.buyPrice && totalFarmEmpty && ownedSeeds === 0) {
              spendable = currentGold;
            }

            const affordable = Math.min(missing, Math.floor(spendable / seedDef.buyPrice));
            if (affordable > 0) {
              try {
                const res = await this.shopService.buyItem(
                  playerId,
                  crop.seedItemId,
                  affordable,
                );
                currentGold = res.player.gold;
                ownedMap.set(crop.seedItemId, ownedSeeds + affordable);
                log('SHOP', `Mua ${affordable} ${seedDef.name}`);
              } catch {
                // ignore
              }
            }
          }
        }

        const plantedSummary = new Map<string, number>();
        for (let i = 0; i < emptyPlots.length; i++) {
          const plot = emptyPlots[i];
          let crop = cropPlan[i];

          // If out of planned seed, try any unlocked seed currently owned in inventory
          if ((ownedMap.get(crop.seedItemId) ?? 0) < 1) {
            const alternate = GAME_DATA.crops.find(
              (c) =>
                c.unlockLevel <= playerLevel && (ownedMap.get(c.seedItemId) ?? 0) > 0,
            );
            if (!alternate) continue;
            crop = alternate;
          }

          try {
            await this.farmService.plantCrop(playerId, plot.plotIndex, crop.id);
            ownedMap.set(crop.seedItemId, (ownedMap.get(crop.seedItemId) ?? 1) - 1);
            affectedPlots.add(plot.plotIndex);
            plantedSummary.set(crop.name, (plantedSummary.get(crop.name) ?? 0) + 1);
          } catch {
            // ignore
          }
        }

        for (const [cropName, count] of plantedSummary.entries()) {
          log('FARM', `Gieo ${count} ${cropName}`);
        }
      }
    }

    // 9b. Full-Auto Social Quests (TALK_NPC & GIFT_NPC for active quests)
    if (config.enabledModules.socialQuests) {
      const activeQuestsNow = snapshot.quests.filter((q) => q.status === QuestStatus.ACTIVE);
      for (const q of activeQuestsNow) {
        const def = QUESTS_BY_ID.get(q.questId);
        if (!def) continue;

        for (const obj of def.objectives) {
          const key = makeObjectiveKey(obj.type, obj.targetId);
          const rem = Math.max(0, obj.quantity - (q.progress[key] ?? 0));
          if (rem <= 0) continue;

          if (obj.type === GameplayEventType.TALK_NPC && obj.targetId) {
            // Respect NPC unlock visibility
            if (obj.targetId === 'jack' && !snapshot.player.worldState.jackReturned) continue;
            if (
              obj.targetId === 'luna' &&
              !snapshot.player.worldState.forestUnlocked &&
              snapshot.player.level < 5
            ) {
              continue;
            }
            try {
              await this.dialogueService.getDialogueForNpc(playerId, obj.targetId, true);
              const npcName = CHARACTERS_BY_ID.get(obj.targetId)?.name ?? obj.targetId;
              log('SOCIAL', `Trò chuyện với ${npcName} (${def.code})`);
            } catch {
              // ignore
            }
          } else if (obj.type === GameplayEventType.GIFT_NPC) {
            const targetNpcId =
              obj.targetId && obj.targetId !== '*' ? obj.targetId : 'henry';
            const npcDef = CHARACTERS_BY_ID.get(targetNpcId);
            const giftableCategories = new Set([
              'CROP',
              'ANIMAL_PRODUCT',
              'FORAGE',
              'FISH',
              'CRAFTED',
            ]);

            let gifted = 0;
            while (gifted < rem) {
              // Prefer favorite item first, else any owned giftable item
              const favCandidate = npcDef?.favoriteItemIds.find(
                (id) => (ownedMap.get(id) ?? 0) >= 1,
              );
              const anyCandidate = Array.from(ownedMap.entries()).find(([id, qty]) => {
                if (qty < 1) return false;
                const itemDef = ITEMS_BY_ID.get(id);
                return Boolean(itemDef && giftableCategories.has(itemDef.category));
              })?.[0];
              const pickId = favCandidate ?? anyCandidate;
              if (!pickId) break;

              try {
                await this.relationshipService.giftNpc(playerId, targetNpcId, pickId);
                ownedMap.set(pickId, (ownedMap.get(pickId) ?? 1) - 1);
                gifted++;
                const itemName = ITEMS_BY_ID.get(pickId)?.name ?? pickId;
                log('SOCIAL', `Tặng ${itemName} cho ${npcDef?.name ?? targetNpcId}`);
              } catch {
                break;
              }
            }
          }
        }
      }
    }

    // 9c. Full-Auto Building Repairs, Tool Upgrades & Quest Decorations
    if (config.enabledModules.upgrades) {
      const activeRepairIds = new Set<string>();
      let needsToolUpgradeQuest = false;
      let neededDecorationsCount = 0;
      const collectMaterialNeeds = new Map<string, number>();

      for (const q of snapshot.quests) {
        if (q.status !== QuestStatus.ACTIVE) continue;
        const def = QUESTS_BY_ID.get(q.questId);
        if (!def) continue;
        for (const obj of def.objectives) {
          const key = makeObjectiveKey(obj.type, obj.targetId);
          const rem = Math.max(0, obj.quantity - (q.progress[key] ?? 0));
          if (rem <= 0) continue;
          if (obj.type === GameplayEventType.REPAIR && obj.targetId) {
            activeRepairIds.add(obj.targetId);
          } else if (obj.type === GameplayEventType.UPGRADE_TOOL) {
            needsToolUpgradeQuest = true;
          } else if (obj.type === GameplayEventType.PLACE_DECORATION) {
            neededDecorationsCount = Math.max(neededDecorationsCount, obj.quantity);
          } else if (obj.type === GameplayEventType.COLLECT && obj.targetId) {
            collectMaterialNeeds.set(obj.targetId, obj.quantity);
          }
        }
      }

      // Buy missing wood/stone from Mia if needed for an active COLLECT or REPAIR quest
      if (config.autoBuySeeds) {
        const buyableMaterials = ['wood', 'stone'];
        for (const matId of buyableMaterials) {
          let requiredQty = collectMaterialNeeds.get(matId) ?? 0;
          for (const bId of activeRepairIds) {
            const b = BUILDINGS_BY_ID.get(bId);
            const c = b?.costItems.find((ci) => ci.itemId === matId);
            if (c) requiredQty = Math.max(requiredQty, c.quantity);
          }
          const owned = ownedMap.get(matId) ?? 0;
          const missing = Math.max(0, requiredQty - owned);
          const matDef = ITEMS_BY_ID.get(matId);
          if (missing > 0 && matDef?.buyPrice && currentGold >= matDef.buyPrice) {
            const affordable = Math.min(missing, Math.floor(currentGold / matDef.buyPrice));
            if (affordable > 0) {
              try {
                const res = await this.shopService.buyItem(playerId, matId, affordable);
                currentGold = res.player.gold;
                ownedMap.set(matId, owned + affordable);
                log('SHOP', `Mua ${affordable} ${matDef.name} để sửa công trình`);
              } catch {
                // ignore
              }
            }
          }
        }
      }

      // Auto-repair eligible buildings (prioritize quest buildings first)
      const orderedBuildings = [...GAME_DATA.buildings].sort((a, b) => {
        const aQuest = activeRepairIds.has(a.id) ? 0 : 1;
        const bQuest = activeRepairIds.has(b.id) ? 0 : 1;
        return aQuest - bQuest || a.requiredLevel - b.requiredLevel;
      });
      for (const b of orderedBuildings) {
        if (snapshot.player.worldState[b.worldFlagKey]) continue;
        if (snapshot.player.level < b.requiredLevel) continue;
        const isQuestTarget = activeRepairIds.has(b.id);
        const usableGold = isQuestTarget
          ? currentGold
          : Math.max(0, currentGold - config.minGoldReserve);
        if (usableGold < b.costGold) continue;
        const hasItems = b.costItems.every((c) => (ownedMap.get(c.itemId) ?? 0) >= c.quantity);
        if (!hasItems) continue;

        try {
          const res = await this.worldService.repairBuilding(playerId, b.id);
          currentGold = res.player.gold;
          for (const c of b.costItems) {
            ownedMap.set(c.itemId, Math.max(0, (ownedMap.get(c.itemId) ?? 0) - c.quantity));
          }
          snapshot.player = res.player;
          log('UPGRADE', `Khôi phục ${b.name}`);
        } catch {
          // ignore
        }
      }

      // Auto-upgrade tools at Jack's Forge
      if (snapshot.player.worldState.forgeRestored) {
        const nextTier = TOOL_TIERS_BY_TIER.get((snapshot.player.toolTier ?? 1) + 1);
        if (nextTier) {
          const usableGold = needsToolUpgradeQuest
            ? currentGold
            : Math.max(0, currentGold - config.minGoldReserve);
          const hasItems = nextTier.costItems.every(
            (c) => (ownedMap.get(c.itemId) ?? 0) >= c.quantity,
          );
          if (usableGold >= nextTier.costGold && hasItems) {
            try {
              const res = await this.mountainService.upgradeTool(playerId);
              currentGold = res.player.gold;
              for (const c of nextTier.costItems) {
                ownedMap.set(c.itemId, Math.max(0, (ownedMap.get(c.itemId) ?? 0) - c.quantity));
              }
              snapshot.player = res.player;
              log('UPGRADE', `Nâng cấp ${nextTier.name}`);
            } catch {
              // ignore
            }
          }
        }
      }

      // Auto-buy & place decorations for active PLACE_DECORATION quests
      if (neededDecorationsCount > (snapshot.player.placedDecorations?.length ?? 0)) {
        const placedSet = new Set(snapshot.player.placedDecorations ?? []);
        for (const decoId of DECORATION_ITEM_IDS) {
          if (placedSet.size >= neededDecorationsCount) break;
          if (placedSet.has(decoId)) continue;
          const def = ITEMS_BY_ID.get(decoId);
          if (!def || def.unlockLevel > snapshot.player.level) continue;

          let owned = ownedMap.get(decoId) ?? 0;
          if (owned < 1 && config.autoBuySeeds && def.buyPrice && currentGold >= def.buyPrice) {
            try {
              const buyRes = await this.shopService.buyItem(playerId, decoId, 1);
              currentGold = buyRes.player.gold;
              owned = 1;
              ownedMap.set(decoId, 1);
              log('SHOP', `Mua trang trí ${def.name}`);
            } catch {
              continue;
            }
          }
          if (owned >= 1) {
            try {
              const decRes = await this.mountainService.toggleDecoration(playerId, decoId);
              placedSet.add(decoId);
              snapshot.player = decRes.player;
              log('UPGRADE', `Đặt trang trí ${def.name}`);
            } catch {
              // ignore
            }
          }
        }
      }
    }

    // 9d. Full-Auto Buy Livestock (balance up to 2 Chickens + 2 Cows when Barn is built)
    if (
      config.enabledModules.buyAnimals &&
      snapshot.player.worldState.barnBuilt &&
      snapshot.animals.length < 4
    ) {
      const chickensOwned = snapshot.animals.filter((a) => a.animalType === 'chicken').length;
      const cowsOwned = snapshot.animals.filter((a) => a.animalType === 'cow').length;

      let desiredType: 'chicken' | 'cow' | null = null;
      let urgentForQuest = false;

      // Check if active quest needs eggs or milk
      for (const q of snapshot.quests) {
        if (q.status !== QuestStatus.ACTIVE) continue;
        const def = QUESTS_BY_ID.get(q.questId);
        if (!def) continue;
        for (const obj of def.objectives) {
          if (obj.type !== GameplayEventType.COLLECT_ANIMAL) continue;
          if (obj.targetId === 'egg' && chickensOwned === 0) {
            desiredType = 'chicken';
            urgentForQuest = true;
          } else if (obj.targetId === 'milk' && cowsOwned === 0 && snapshot.player.level >= 3) {
            desiredType = 'cow';
            urgentForQuest = true;
          }
        }
      }

      if (!desiredType) {
        if (chickensOwned < 2) {
          desiredType = 'chicken';
        } else if (cowsOwned < 2 && snapshot.player.level >= 3) {
          desiredType = 'cow';
        }
      }

      if (desiredType) {
        const animalDef = ANIMALS_BY_ID.get(desiredType);
        const usableGold = urgentForQuest
          ? currentGold
          : Math.max(0, currentGold - config.minGoldReserve);
        if (
          animalDef &&
          snapshot.player.level >= animalDef.unlockLevel &&
          usableGold >= animalDef.buyPrice
        ) {
          try {
            const res = await this.livestockService.buyAnimal(playerId, desiredType);
            currentGold = res.player.gold;
            log('LIVESTOCK', `Mua thêm 1 ${animalDef.name}`);
          } catch {
            // ignore
          }
        }
      }
    }

    // 10. Final sweep: claim any quests/dailies/achievements completed during this cycle
    let finalSnapshot = await this.gameStateService.getSnapshot(playerId);
    if (config.enabledModules.claimRewards) {
      const beforeCount = actionEntries.length;
      await this.claimEligibleRewards(playerId, finalSnapshot, log);
      if (actionEntries.length > beforeCount) {
        finalSnapshot = await this.gameStateService.getSnapshot(playerId);
      }
    }

    const deltaGold = finalSnapshot.player.gold - initialGold;
    const deltaXp = finalSnapshot.player.xp - initialXp;
    const nextDueInSec = this.computeNextDueInSec(finalSnapshot, config, Date.now());

    return {
      actionsTaken: actionEntries.map((e) => e.message),
      actionEntries,
      deltaGold,
      deltaXp,
      nextDueInSec,
      affectedPlotIndices: Array.from(affectedPlots),
      snapshot: finalSnapshot,
    };
  }
}
