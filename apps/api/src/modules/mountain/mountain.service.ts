import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  GameplayEventType,
  type ClaimAchievementResponseDto,
  type ClaimDailyQuestResponseDto,
  type CraftActionResponseDto,
  type MineActionResponseDto,
  type ToggleDecorationResponseDto,
  type ToolUpgradeResponseDto,
} from '@happy-valley/shared';
import {
  ACHIEVEMENTS_BY_ID,
  DECORATION_ITEM_IDS,
  GAME_DATA,
  ITEMS_BY_ID,
  MINE_NODES,
  RECIPES_BY_ID,
  TOOL_TIERS_BY_TIER,
} from '@happy-valley/game-data';
import { IdempotencyService } from '../../database/idempotency.service';
import { Player, type PlayerDocument } from '../../database/schemas';
import {
  DAILY_QUEST_TEMPLATES,
  GameStateService,
  getTodayDateKey,
} from '../game/game-state.service';
import { InventoryService } from '../inventory/inventory.service';
import { QuestEngineService } from '../story/quest-engine.service';

const MINE_COOLDOWN_MS = 35_000;
const MOUNTAIN_UNLOCK_LEVEL = 6;

function pickWeighted<T extends { weight: number }>(entries: readonly T[]): T {
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  let roll = Math.random() * total;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll <= 0) return entry;
  }
  return entries[entries.length - 1];
}

@Injectable()
export class MountainService {
  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    private readonly gameStateService: GameStateService,
    private readonly inventoryService: InventoryService,
    private readonly questEngine: QuestEngineService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async mineNode(playerId: string, nodeIndex: number): Promise<MineActionResponseDto> {
    if (!Number.isInteger(nodeIndex) || nodeIndex < 0 || nodeIndex >= MINE_NODES.length) {
      throw new BadRequestException('Mạch khoáng sản không hợp lệ (0..2).');
    }

    const playerObjectId = new Types.ObjectId(playerId);
    const now = new Date();
    const nextReadyAt = new Date(now.getTime() + MINE_COOLDOWN_MS);
    const fieldKey = `mineNodeReadyAt.${nodeIndex}`;

    const claimed = await this.playerModel.findOneAndUpdate(
      {
        _id: playerObjectId,
        $and: [
          {
            $or: [
              { 'worldState.mountainUnlocked': true },
              { 'worldState.forgeRestored': true },
              { level: { $gte: MOUNTAIN_UNLOCK_LEVEL } },
            ],
          },
          {
            $or: [
              { [fieldKey]: { $exists: false } },
              { [fieldKey]: null },
              { [fieldKey]: { $lte: now } },
            ],
          },
        ],
      },
      {
        $set: {
          [fieldKey]: nextReadyAt,
          'worldState.mountainUnlocked': true,
        },
        $addToSet: { 'worldState.unlockedZones': 'mountain' },
      },
      { new: true },
    );

    if (!claimed) {
      const existing = await this.playerModel.findById(playerObjectId);
      if (!existing) throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
      const unlocked =
        Boolean(existing.worldState?.mountainUnlocked) ||
        Boolean(existing.worldState?.forgeRestored) ||
        existing.level >= MOUNTAIN_UNLOCK_LEVEL;
      if (!unlocked) {
        throw new ForbiddenException(
          `Mỏ phía Bắc mở khóa ở cấp ${MOUNTAIN_UNLOCK_LEVEL} hoặc sau khi hoàn thành Chapter 3.`,
        );
      }

      const rawMap = existing.mineNodeReadyAt;
      const readyDate =
        rawMap instanceof Map
          ? rawMap.get(String(nodeIndex))
          : (rawMap as Record<string, Date | undefined> | undefined)?.[String(nodeIndex)];
      const remainingSec = readyDate
        ? Math.max(1, Math.ceil((new Date(readyDate).getTime() - now.getTime()) / 1000))
        : 1;
      throw new ConflictException(
        `Mạch đá này đang hồi phục, hãy quay lại sau ${remainingSec} giây nhé.`,
      );
    }

    const picked = pickWeighted(GAME_DATA.ores);
    await this.inventoryService.addItem(playerObjectId, picked.itemId, 1);
    const isNewDiscovery = await this.gameStateService.recordDiscovery(
      playerObjectId,
      picked.itemId,
    );

    const totalXp = picked.xpReward + (isNewDiscovery ? 15 : 0);
    const { player, leveledUp } = await this.gameStateService.grantXp(playerObjectId, totalXp);

    const quests = await this.questEngine.recordEvents(playerId, [
      { playerId, type: GameplayEventType.MINE, targetId: picked.itemId, quantity: 1 },
      { playerId, type: GameplayEventType.COLLECT, targetId: picked.itemId, quantity: 1 },
    ]);
    const refreshedPlayer = (await this.playerModel.findById(playerObjectId)) ?? player;
    const inventory = await this.inventoryService.getInventory(playerObjectId);

    return {
      nodeIndex,
      foundOre: { itemId: picked.itemId, quantity: 1 },
      isNewDiscovery,
      xpGained: totalXp,
      leveledUp,
      mountain: this.gameStateService.toMountainStateDto(refreshedPlayer),
      player: this.gameStateService.toPlayerDto(refreshedPlayer),
      inventory,
      quests,
      dailyQuests: this.gameStateService.toDailyQuestsDto(refreshedPlayer),
      serverTime: now.toISOString(),
    };
  }

  craftRecipe(
    playerId: string,
    recipeId: string,
    idempotencyKey?: string,
  ): Promise<CraftActionResponseDto> {
    return this.idempotencyService.runIdempotent(
      playerId,
      idempotencyKey,
      `POST /api/mountain/craft/${recipeId}`,
      async () => {
        const recipe = RECIPES_BY_ID.get(recipeId);
        if (!recipe) {
          throw new NotFoundException('Công thức chế tác không tồn tại.');
        }

        const playerObjectId = new Types.ObjectId(playerId);
        const player = await this.playerModel.findById(playerObjectId);
        if (!player) throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');

        if (player.level < recipe.requiredLevel) {
          throw new ForbiddenException(
            `${recipe.name} yêu cầu cấp ${recipe.requiredLevel} (hiện tại Lv.${player.level}).`,
          );
        }
        if (recipe.requiresForge && !player.worldState?.forgeRestored) {
          throw new BadRequestException(
            `Cần khôi phục Lò rèn của Jack trước khi chế tác ${recipe.name}.`,
          );
        }

        const currentInv = await this.inventoryService.getInventory(playerObjectId);
        const ownedMap = new Map(currentInv.map((i) => [i.itemId, i.quantity]));
        for (const ing of recipe.ingredients) {
          const owned = ownedMap.get(ing.itemId) ?? 0;
          if (owned < ing.quantity) {
            const name = ITEMS_BY_ID.get(ing.itemId)?.name ?? ing.itemId;
            throw new BadRequestException(
              `Thiếu ${name} để chế tác ${recipe.name} (cần ${ing.quantity}, hiện có ${owned}).`,
            );
          }
        }

        const consumed: { itemId: string; quantity: number }[] = [];
        try {
          for (const ing of recipe.ingredients) {
            await this.inventoryService.consumeItem(playerObjectId, ing.itemId, ing.quantity);
            consumed.push(ing);
          }
        } catch (error) {
          for (const item of consumed) {
            await this.inventoryService.addItem(playerObjectId, item.itemId, item.quantity);
          }
          throw error;
        }

        await this.inventoryService.addItem(
          playerObjectId,
          recipe.outputItemId,
          recipe.outputQuantity,
        );
        const { player: xpPlayer, leveledUp } = await this.gameStateService.grantXp(
          playerObjectId,
          recipe.xpReward,
        );
        const quests = await this.questEngine.recordEvents(playerId, [
          {
            playerId,
            type: GameplayEventType.CRAFT,
            targetId: recipe.outputItemId,
            quantity: recipe.outputQuantity,
          },
          {
            playerId,
            type: GameplayEventType.COLLECT,
            targetId: recipe.outputItemId,
            quantity: recipe.outputQuantity,
          },
        ]);

        const refreshedPlayer = (await this.playerModel.findById(playerObjectId)) ?? xpPlayer;
        const inventory = await this.inventoryService.getInventory(playerObjectId);

        return {
          recipeId: recipe.id,
          craftedItem: { itemId: recipe.outputItemId, quantity: recipe.outputQuantity },
          xpGained: recipe.xpReward,
          leveledUp,
          player: this.gameStateService.toPlayerDto(refreshedPlayer),
          inventory,
          quests,
          dailyQuests: this.gameStateService.toDailyQuestsDto(refreshedPlayer),
          serverTime: new Date().toISOString(),
        };
      },
    );
  }

  upgradeTool(
    playerId: string,
    idempotencyKey?: string,
  ): Promise<ToolUpgradeResponseDto> {
    return this.idempotencyService.runIdempotent(
      playerId,
      idempotencyKey,
      'POST /api/mountain/tools/upgrade',
      async () => {
        const playerObjectId = new Types.ObjectId(playerId);
        const existing = await this.playerModel.findById(playerObjectId);
        if (!existing) throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');

        if (!existing.worldState?.forgeRestored) {
          throw new BadRequestException(
            'Hãy khôi phục Lò rèn của Jack trước khi nâng cấp công cụ.',
          );
        }

        const currentTier = existing.toolTier ?? 1;
        const nextTierDef = TOOL_TIERS_BY_TIER.get(currentTier + 1);
        if (!nextTierDef) {
          throw new ConflictException('Công cụ của bạn đã đạt cấp tối đa rồi!');
        }

        if (existing.gold < nextTierDef.costGold) {
          throw new BadRequestException(
            `Không đủ vàng để rèn ${nextTierDef.name} (cần ${nextTierDef.costGold}G).`,
          );
        }

        const currentInv = await this.inventoryService.getInventory(playerObjectId);
        const ownedMap = new Map(currentInv.map((i) => [i.itemId, i.quantity]));
        for (const cost of nextTierDef.costItems) {
          const owned = ownedMap.get(cost.itemId) ?? 0;
          if (owned < cost.quantity) {
            const name = ITEMS_BY_ID.get(cost.itemId)?.name ?? cost.itemId;
            throw new BadRequestException(
              `Thiếu ${name} để nâng cấp (cần ${cost.quantity}, hiện có ${owned}).`,
            );
          }
        }

        const consumed: { itemId: string; quantity: number }[] = [];
        try {
          for (const cost of nextTierDef.costItems) {
            await this.inventoryService.consumeItem(playerObjectId, cost.itemId, cost.quantity);
            consumed.push(cost);
          }
        } catch (error) {
          for (const item of consumed) {
            await this.inventoryService.addItem(playerObjectId, item.itemId, item.quantity);
          }
          throw error;
        }

        const updated = await this.playerModel.findOneAndUpdate(
          {
            _id: playerObjectId,
            toolTier: currentTier,
            gold: { $gte: nextTierDef.costGold },
          },
          {
            $inc: { gold: -nextTierDef.costGold },
            $set: { toolTier: nextTierDef.tier },
          },
          { new: true },
        );

        if (!updated) {
          for (const item of consumed) {
            await this.inventoryService.addItem(playerObjectId, item.itemId, item.quantity);
          }
          throw new ConflictException('Nâng cấp công cụ vừa thay đổi, vui lòng thử lại.');
        }

        const quests = await this.questEngine.recordEvents(playerId, [
          {
            playerId,
            type: GameplayEventType.UPGRADE_TOOL,
            targetId: `tier_${nextTierDef.tier}`,
            quantity: 1,
          },
        ]);
        const inventory = await this.inventoryService.getInventory(playerObjectId);

        return {
          newTier: nextTierDef.tier,
          player: this.gameStateService.toPlayerDto(updated),
          inventory,
          quests,
          serverTime: new Date().toISOString(),
        };
      },
    );
  }

  async toggleDecoration(
    playerId: string,
    decorationId: string,
  ): Promise<ToggleDecorationResponseDto> {
    if (!(DECORATION_ITEM_IDS as readonly string[]).includes(decorationId)) {
      throw new NotFoundException('Vật phẩm trang trí không tồn tại.');
    }

    const playerObjectId = new Types.ObjectId(playerId);
    const player = await this.playerModel.findById(playerObjectId);
    if (!player) throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');

    const currentlyPlaced = (player.placedDecorations ?? []).includes(decorationId);
    if (!currentlyPlaced) {
      const inv = await this.inventoryService.getInventory(playerObjectId);
      const owned = inv.find((i) => i.itemId === decorationId)?.quantity ?? 0;
      if (owned < 1) {
        const name = ITEMS_BY_ID.get(decorationId)?.name ?? decorationId;
        throw new BadRequestException(
          `Bạn chưa sở hữu ${name}. Hãy mua tại Quầy Mia hoặc nhận từ nhiệm vụ nhé!`,
        );
      }
    }

    const updated = await this.playerModel.findByIdAndUpdate(
      playerObjectId,
      currentlyPlaced
        ? { $pull: { placedDecorations: decorationId } }
        : { $addToSet: { placedDecorations: decorationId } },
      { new: true },
    );

    if (!updated) throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');

    const quests = !currentlyPlaced
      ? await this.questEngine.recordEvents(playerId, [
          {
            playerId,
            type: GameplayEventType.PLACE_DECORATION,
            targetId: decorationId,
            quantity: 1,
          },
        ])
      : await this.questEngine.getPlayerQuests(playerObjectId);

    return {
      decorationId,
      placed: !currentlyPlaced,
      player: this.gameStateService.toPlayerDto(updated),
      quests,
      serverTime: new Date().toISOString(),
    };
  }

  async claimAchievement(
    playerId: string,
    achievementId: string,
  ): Promise<ClaimAchievementResponseDto> {
    const def = ACHIEVEMENTS_BY_ID.get(achievementId);
    if (!def) throw new NotFoundException('Thành tựu không tồn tại.');

    const playerObjectId = new Types.ObjectId(playerId);
    const player = await this.playerModel.findById(playerObjectId);
    if (!player) throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');

    if ((player.claimedAchievements ?? []).includes(def.id)) {
      throw new ConflictException('Bạn đã nhận thưởng thành tựu này rồi.');
    }

    const metricValue = (() => {
      switch (def.metric) {
        case 'totalHarvests':
          return player.stats?.totalHarvests ?? 0;
        case 'totalForages':
          return player.stats?.totalForages ?? 0;
        case 'totalFishCaught':
          return player.stats?.totalFishCaught ?? 0;
        case 'totalMines':
          return player.stats?.totalMines ?? 0;
        case 'totalCrafts':
          return player.stats?.totalCrafts ?? 0;
        case 'totalOrdersDelivered':
          return player.stats?.totalOrdersDelivered ?? 0;
        case 'discoveredCount':
          return (player.discoveredItems ?? []).length;
        case 'decorationsPlaced':
          return (player.placedDecorations ?? []).length;
        case 'festivalHeld':
          return player.worldState?.festivalHeld ? 1 : 0;
      }
    })();

    if (metricValue < def.target) {
      throw new BadRequestException(
        `Thành tựu "${def.title}" chưa đủ điều kiện (${metricValue}/${def.target}).`,
      );
    }

    const claimedDoc = await this.playerModel.findOneAndUpdate(
      { _id: playerObjectId, claimedAchievements: { $ne: def.id } },
      {
        $addToSet: { claimedAchievements: def.id },
        $inc: { gold: def.rewardGold },
      },
      { new: true },
    );

    if (!claimedDoc) {
      throw new ConflictException('Bạn đã nhận thưởng thành tựu này rồi.');
    }

    const { player: finalPlayer, leveledUp } = await this.gameStateService.grantXp(
      playerObjectId,
      def.rewardXp,
    );

    return {
      achievementId: def.id,
      rewardGold: def.rewardGold,
      rewardXp: def.rewardXp,
      leveledUp,
      player: this.gameStateService.toPlayerDto(finalPlayer),
      serverTime: new Date().toISOString(),
    };
  }

  async claimDailyQuest(
    playerId: string,
    dailyId: string,
  ): Promise<ClaimDailyQuestResponseDto> {
    const tpl = DAILY_QUEST_TEMPLATES.find((d) => d.dailyId === dailyId);
    if (!tpl) throw new NotFoundException('Nhiệm vụ hàng ngày không tồn tại.');

    const playerObjectId = new Types.ObjectId(playerId);
    const todayKey = getTodayDateKey();
    const player = await this.playerModel.findById(playerObjectId);
    if (!player) throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');

    const dailies = this.gameStateService.toDailyQuestsDto(player, todayKey);
    const targetDaily = dailies.find((d) => d.dailyId === dailyId);
    if (!targetDaily || targetDaily.progress < targetDaily.targetQuantity) {
      throw new BadRequestException('Nhiệm vụ hàng ngày này chưa hoàn thành.');
    }
    if (targetDaily.claimed) {
      throw new ConflictException('Bạn đã nhận thưởng nhiệm vụ ngày này rồi.');
    }

    const claimedDoc = await this.playerModel.findOneAndUpdate(
      {
        _id: playerObjectId,
        dailyDateKey: todayKey,
        dailyClaimedIds: { $ne: dailyId },
      },
      {
        $addToSet: { dailyClaimedIds: dailyId },
        $inc: { gold: tpl.rewardGold },
      },
      { new: true },
    );

    if (!claimedDoc) {
      throw new ConflictException('Bạn đã nhận thưởng nhiệm vụ ngày này rồi.');
    }

    const { player: xpPlayer, leveledUp } = await this.gameStateService.grantXp(
      playerObjectId,
      tpl.rewardXp,
    );

    const quests = await this.questEngine.recordEvents(playerId, [
      { playerId, type: GameplayEventType.CLAIM_DAILY, targetId: dailyId, quantity: 1 },
    ]);
    const refreshedPlayer = (await this.playerModel.findById(playerObjectId)) ?? xpPlayer;

    return {
      dailyId,
      rewardGold: tpl.rewardGold,
      rewardXp: tpl.rewardXp,
      leveledUp,
      player: this.gameStateService.toPlayerDto(refreshedPlayer),
      dailyQuests: this.gameStateService.toDailyQuestsDto(refreshedPlayer, todayKey),
      quests,
      serverTime: new Date().toISOString(),
    };
  }
}
