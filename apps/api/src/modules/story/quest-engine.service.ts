import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  GameplayEventType,
  makeObjectiveKey,
  PlotState,
  QuestStatus,
  type ClaimQuestResponseDto,
  type GameplayEventPayload,
  type PlayerQuestDto,
} from '@happy-valley/shared';
import {
  BOTANICAL_ITEM_IDS,
  BUILDINGS_BY_ID,
  ITEMS_BY_ID,
  QUESTS_BY_ID,
  type QuestObjectiveDef,
} from '@happy-valley/game-data';
import { IdempotencyService } from '../../database/idempotency.service';
import {
  FarmPlot,
  Player,
  PlayerItem,
  PlayerQuest,
  type FarmPlotDocument,
  type PlayerDocument,
  type PlayerItemDocument,
  type PlayerQuestDocument,
} from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import { InventoryService } from '../inventory/inventory.service';
import { RewardService } from '../reward/reward.service';

const INITIAL_WEED_PLOTS = 5;

@Injectable()
export class QuestEngineService {
  constructor(
    @InjectModel(PlayerQuest.name)
    private readonly playerQuestModel: Model<PlayerQuestDocument>,
    @InjectModel(Player.name)
    private readonly playerModel: Model<PlayerDocument>,
    @InjectModel(FarmPlot.name)
    private readonly farmPlotModel: Model<FarmPlotDocument>,
    @InjectModel(PlayerItem.name)
    private readonly playerItemModel: Model<PlayerItemDocument>,
    private readonly gameStateService: GameStateService,
    private readonly inventoryService: InventoryService,
    private readonly rewardService: RewardService,
    private readonly idempotencyService: IdempotencyService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private matchesObjective(
    objective: QuestObjectiveDef,
    event: GameplayEventPayload,
  ): boolean {
    if (objective.type !== event.type) return false;
    if (!objective.targetId || objective.targetId === '*') return true;
    if (objective.targetId === 'any_crop') {
      if (!event.targetId) return false;
      const itemDef = ITEMS_BY_ID.get(event.targetId);
      return itemDef?.category === 'CROP';
    }
    return objective.targetId === event.targetId;
  }

  private getProgressValue(doc: PlayerQuestDocument, key: string): number {
    if (doc.progress instanceof Map) {
      return Number(doc.progress.get(key) ?? 0);
    }
    const record = doc.progress as unknown as Record<string, number> | undefined;
    return Number(record?.[key] ?? 0);
  }

  private setProgressValue(doc: PlayerQuestDocument, key: string, value: number): void {
    if (doc.progress instanceof Map) {
      doc.progress.set(key, value);
    } else {
      const map = new Map<string, number>(Object.entries(doc.progress ?? {}));
      map.set(key, value);
      doc.progress = map;
    }
    doc.markModified('progress');
  }

  async getPlayerQuests(playerId: Types.ObjectId): Promise<PlayerQuestDto[]> {
    const docs = await this.playerQuestModel
      .find({ playerId })
      .sort({ createdAt: 1, questId: 1 });
    return docs.map((doc) => this.gameStateService.toQuestDto(doc));
  }

  /**
   * Synchronizes state-derived objectives (COLLECT, REPAIR, CLEAR_PLOT) on all active quests
   * so players never soft-lock if they already gathered resources or cleared plots before a quest unlocked.
   */
  async syncStateBasedObjectives(playerId: Types.ObjectId): Promise<void> {
    const activeQuests = await this.playerQuestModel.find({
      playerId,
      status: QuestStatus.ACTIVE,
    });
    if (activeQuests.length === 0) return;

    const [player, items, remainingWeeds] = await Promise.all([
      this.playerModel.findById(playerId).lean(),
      this.playerItemModel.find({ playerId, quantity: { $gt: 0 } }).lean(),
      this.farmPlotModel.countDocuments({ playerId, state: PlotState.WEEDS }),
    ]);

    const ownedMap = new Map(items.map((i) => [i.itemId, i.quantity]));
    const clearedWeedsCount = Math.max(0, INITIAL_WEED_PLOTS - remainingWeeds);
    const discoveredBotanicalCount = (player?.discoveredItems ?? []).filter((id) =>
      (BOTANICAL_ITEM_IDS as readonly string[]).includes(id),
    ).length;

    for (const doc of activeQuests) {
      const def = QUESTS_BY_ID.get(doc.questId);
      if (!def) continue;

      let changed = false;

      for (const obj of def.objectives) {
        const key = makeObjectiveKey(obj.type, obj.targetId);
        const current = this.getProgressValue(doc, key);
        let synced = current;

        if (obj.type === GameplayEventType.COLLECT && obj.targetId) {
          const owned = ownedMap.get(obj.targetId) ?? 0;
          synced = Math.min(obj.quantity, Math.max(current, owned));
        } else if (obj.type === GameplayEventType.CLEAR_PLOT) {
          synced = Math.min(obj.quantity, Math.max(current, clearedWeedsCount));
        } else if (obj.type === GameplayEventType.DISCOVER_BOTANICAL) {
          synced = Math.min(obj.quantity, Math.max(current, discoveredBotanicalCount));
        } else if (obj.type === GameplayEventType.UPGRADE_TOOL) {
          const upgradesDone = Math.max(0, (player?.toolTier ?? 1) - 1);
          synced = Math.min(obj.quantity, Math.max(current, upgradesDone));
        } else if (obj.type === GameplayEventType.PLACE_DECORATION) {
          const placedCount = player?.placedDecorations?.length ?? 0;
          synced = Math.min(obj.quantity, Math.max(current, placedCount));
        } else if (obj.type === GameplayEventType.REPAIR && obj.targetId && player?.worldState) {
          const building = BUILDINGS_BY_ID.get(obj.targetId);
          if (building && Boolean(player.worldState[building.worldFlagKey])) {
            synced = obj.quantity;
          }
        }

        if (synced !== current) {
          this.setProgressValue(doc, key, synced);
          changed = true;
        }
      }

      const allComplete = def.objectives.every((obj) => {
        const key = makeObjectiveKey(obj.type, obj.targetId);
        return this.getProgressValue(doc, key) >= obj.quantity;
      });

      if (allComplete && doc.status === QuestStatus.ACTIVE) {
        doc.status = QuestStatus.COMPLETED;
        doc.completedAt = new Date();
        changed = true;
      }

      if (changed) {
        await doc.save();
      }
    }
  }

  async activateQuests(playerId: Types.ObjectId, questIds: string[]): Promise<string[]> {
    const activated: string[] = [];

    for (const questId of questIds) {
      const def = QUESTS_BY_ID.get(questId);
      if (!def) continue;

      const res = await this.playerQuestModel.updateOne(
        { playerId, questId: def.id },
        {
          $setOnInsert: {
            playerId,
            questId: def.id,
            chapterId: def.chapterId,
            status: QuestStatus.ACTIVE,
            progress: {},
            completedAt: null,
            claimedAt: null,
          },
        },
        { upsert: true },
      );

      if (res.upsertedCount > 0) {
        activated.push(def.id);
      }
    }

    if (activated.length > 0) {
      await this.syncStateBasedObjectives(playerId);
    }

    return activated;
  }

  async recordEvents(
    playerId: string,
    events: GameplayEventPayload[],
  ): Promise<PlayerQuestDto[]> {
    for (const evt of events) {
      this.eventEmitter.emit('gameplay.event', evt);
    }

    const playerObjectId = new Types.ObjectId(playerId);
    await this.gameStateService.recordGameplayStatsAndDaily(playerObjectId, events);
    const activeQuests = await this.playerQuestModel.find({
      playerId: playerObjectId,
      status: QuestStatus.ACTIVE,
    });

    for (const doc of activeQuests) {
      const def = QUESTS_BY_ID.get(doc.questId);
      if (!def) continue;

      let changed = false;

      for (const evt of events) {
        for (const obj of def.objectives) {
          if (!this.matchesObjective(obj, evt)) continue;

          const key = makeObjectiveKey(obj.type, obj.targetId);
          const prev = this.getProgressValue(doc, key);
          const next = Math.min(obj.quantity, prev + evt.quantity);
          if (next !== prev) {
            this.setProgressValue(doc, key, next);
            changed = true;
          }
        }
      }

      if (changed) {
        const allComplete = def.objectives.every((obj) => {
          const key = makeObjectiveKey(obj.type, obj.targetId);
          return this.getProgressValue(doc, key) >= obj.quantity;
        });

        if (allComplete) {
          doc.status = QuestStatus.COMPLETED;
          doc.completedAt = new Date();
        }
        await doc.save();
      }
    }

    await this.syncStateBasedObjectives(playerObjectId);
    return this.getPlayerQuests(playerObjectId);
  }

  claimQuest(
    playerId: string,
    questId: string,
    idempotencyKey?: string,
  ): Promise<ClaimQuestResponseDto> {
    return this.idempotencyService.runIdempotent(
      playerId,
      idempotencyKey,
      `POST /api/quests/${questId}/claim`,
      async () => {
        const def = QUESTS_BY_ID.get(questId);
        if (!def) {
          throw new NotFoundException('Nhiệm vụ không tồn tại.');
        }

        const playerObjectId = new Types.ObjectId(playerId);
        const now = new Date();

        // Atomic CAS guarantees a quest reward can NEVER be claimed twice concurrently
        const claimedDoc = await this.playerQuestModel.findOneAndUpdate(
          {
            playerId: playerObjectId,
            questId: def.id,
            status: QuestStatus.COMPLETED,
          },
          {
            $set: {
              status: QuestStatus.CLAIMED,
              claimedAt: now,
            },
          },
          { new: true },
        );

        if (!claimedDoc) {
          const existing = await this.playerQuestModel.findOne({
            playerId: playerObjectId,
            questId: def.id,
          });
          if (!existing) {
            throw new NotFoundException('Bạn chưa mở khóa nhiệm vụ này.');
          }
          if (existing.status === QuestStatus.CLAIMED) {
            throw new ConflictException('Bạn đã nhận thưởng nhiệm vụ này rồi.');
          }
          throw new BadRequestException('Nhiệm vụ chưa hoàn thành đủ mục tiêu.');
        }

        const { player, leveledUp } = await this.rewardService.grantRewards(
          playerObjectId,
          def.rewards,
        );
        const unlockedQuestIds = await this.activateQuests(
          playerObjectId,
          def.nextQuestIds,
        );
        const [inventory, quests] = await Promise.all([
          this.inventoryService.getInventory(playerObjectId),
          this.getPlayerQuests(playerObjectId),
        ]);

        return {
          questId: def.id,
          rewards: {
            gold: def.rewards.gold,
            exp: def.rewards.exp,
            items: def.rewards.items,
            unlockFeatures: def.rewards.unlockFeatures,
          },
          unlockedQuestIds,
          leveledUp,
          player: this.gameStateService.toPlayerDto(player),
          inventory,
          quests,
          serverTime: now.toISOString(),
        };
      },
    );
  }
}
