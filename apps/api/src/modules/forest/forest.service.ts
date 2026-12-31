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
  type FishActionResponseDto,
  type ForageActionResponseDto,
  type GameplayEventPayload,
} from '@happy-valley/shared';
import {
  BOTANICAL_ITEM_IDS,
  FOREST_SPOTS,
  GAME_DATA,
} from '@happy-valley/game-data';
import { Player, type PlayerDocument } from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import { InventoryService } from '../inventory/inventory.service';
import { QuestEngineService } from '../story/quest-engine.service';

const FORAGE_COOLDOWN_MS = 30_000;
const FISHING_COOLDOWN_MS = 12_000;
const FOREST_UNLOCK_LEVEL = 5;
const FIRST_DISCOVERY_FORAGE_XP = 15;
const FIRST_DISCOVERY_FISH_XP = 20;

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
export class ForestService {
  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    private readonly gameStateService: GameStateService,
    private readonly inventoryService: InventoryService,
    private readonly questEngine: QuestEngineService,
  ) {}

  private assertValidSpot(spotIndex: number): void {
    if (
      !Number.isInteger(spotIndex) ||
      spotIndex < 0 ||
      spotIndex >= FOREST_SPOTS.length
    ) {
      throw new BadRequestException('Điểm hái thực vật không hợp lệ (0..2).');
    }
  }

  async forageSpot(
    playerId: string,
    spotIndex: number,
  ): Promise<ForageActionResponseDto> {
    this.assertValidSpot(spotIndex);
    const playerObjectId = new Types.ObjectId(playerId);
    const now = new Date();
    const nextReadyAt = new Date(now.getTime() + FORAGE_COOLDOWN_MS);
    const fieldKey = `forestSpotReadyAt.${spotIndex}`;

    // Atomic CAS: player must have forest access AND spot must not be on cooldown
    const claimed = await this.playerModel.findOneAndUpdate(
      {
        _id: playerObjectId,
        $and: [
          {
            $or: [
              { 'worldState.forestUnlocked': true },
              { 'worldState.bridgeRepaired': true },
              { level: { $gte: FOREST_UNLOCK_LEVEL } },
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
          'worldState.forestUnlocked': true,
        },
        $addToSet: { 'worldState.unlockedZones': 'forest' },
      },
      { new: true },
    );

    if (!claimed) {
      const existing = await this.playerModel.findById(playerObjectId);
      if (!existing) {
        throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
      }
      const unlocked =
        Boolean(existing.worldState?.forestUnlocked) ||
        Boolean(existing.worldState?.bridgeRepaired) ||
        existing.level >= FOREST_UNLOCK_LEVEL;
      if (!unlocked) {
        throw new ForbiddenException(
          `Khu rừng phía Đông mở khóa ở cấp ${FOREST_UNLOCK_LEVEL} hoặc sau khi hoàn thành Chapter 2.`,
        );
      }

      const rawMap = existing.forestSpotReadyAt;
      const readyDate =
        rawMap instanceof Map
          ? rawMap.get(String(spotIndex))
          : (rawMap as Record<string, Date | undefined> | undefined)?.[
              String(spotIndex)
            ];
      const remainingSec = readyDate
        ? Math.max(1, Math.ceil((new Date(readyDate).getTime() - now.getTime()) / 1000))
        : 1;
      throw new ConflictException(
        `Điểm hái này đang hồi sinh, hãy quay lại sau ${remainingSec} giây nhé.`,
      );
    }

    // Gentle pity boost for undiscovered botanicals so completing Luna's codex feels rewarding
    const discoveredSet = new Set(claimed.discoveredItems ?? []);
    const weightedPool = GAME_DATA.forageables.map((entry) => ({
      ...entry,
      weight: discoveredSet.has(entry.itemId) ? entry.weight : Math.round(entry.weight * 1.45),
    }));
    const picked = pickWeighted(weightedPool);

    await this.inventoryService.addItem(playerObjectId, picked.itemId, 1);
    const isNewDiscovery = await this.gameStateService.recordDiscovery(
      playerObjectId,
      picked.itemId,
    );

    const totalXp = picked.xpReward + (isNewDiscovery ? FIRST_DISCOVERY_FORAGE_XP : 0);
    const { player, leveledUp } = await this.gameStateService.grantXp(
      playerObjectId,
      totalXp,
    );

    const events: GameplayEventPayload[] = [
      {
        playerId,
        type: GameplayEventType.FORAGE,
        targetId: picked.itemId,
        quantity: 1,
      },
      {
        playerId,
        type: GameplayEventType.COLLECT,
        targetId: picked.itemId,
        quantity: 1,
      },
    ];
    if (
      isNewDiscovery &&
      (BOTANICAL_ITEM_IDS as readonly string[]).includes(picked.itemId)
    ) {
      events.push({
        playerId,
        type: GameplayEventType.DISCOVER_BOTANICAL,
        targetId: picked.itemId,
        quantity: 1,
      });
    }

    const quests = await this.questEngine.recordEvents(playerId, events);
    const inventory = await this.inventoryService.getInventory(playerObjectId);

    return {
      spotIndex,
      foundItem: { itemId: picked.itemId, quantity: 1 },
      isNewDiscovery,
      xpGained: totalXp,
      leveledUp,
      forest: this.gameStateService.toForestStateDto(player),
      player: this.gameStateService.toPlayerDto(player),
      inventory,
      quests,
      serverTime: now.toISOString(),
    };
  }

  async fishAtLake(playerId: string): Promise<FishActionResponseDto> {
    const playerObjectId = new Types.ObjectId(playerId);
    const now = new Date();
    const nextReadyAt = new Date(now.getTime() + FISHING_COOLDOWN_MS);

    // Atomic CAS: player must have repaired forest_bridge AND fishing must not be on cooldown
    const claimed = await this.playerModel.findOneAndUpdate(
      {
        _id: playerObjectId,
        'worldState.bridgeRepaired': true,
        $or: [
          { fishingReadyAt: { $exists: false } },
          { fishingReadyAt: null },
          { fishingReadyAt: { $lte: now } },
        ],
      },
      { $set: { fishingReadyAt: nextReadyAt } },
      { new: true },
    );

    if (!claimed) {
      const existing = await this.playerModel.findById(playerObjectId);
      if (!existing) {
        throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
      }
      if (!existing.worldState?.bridgeRepaired) {
        throw new BadRequestException(
          'Hãy khôi phục Cây cầu gỗ phía Đông trước khi câu cá tại Hồ rừng.',
        );
      }
      const remainingSec = existing.fishingReadyAt
        ? Math.max(
            1,
            Math.ceil((existing.fishingReadyAt.getTime() - now.getTime()) / 1000),
          )
        : 1;
      throw new ConflictException(
        `Cá đang lặn xuống sâu, chờ thêm ${remainingSec} giây rồi thả cần tiếp nhé.`,
      );
    }

    const discoveredSet = new Set(claimed.discoveredItems ?? []);
    const weightedPool = GAME_DATA.fish.map((entry) => ({
      ...entry,
      weight: discoveredSet.has(entry.itemId) ? entry.weight : Math.round(entry.weight * 1.4),
    }));
    const picked = pickWeighted(weightedPool);

    await this.inventoryService.addItem(playerObjectId, picked.itemId, 1);
    const isNewDiscovery = await this.gameStateService.recordDiscovery(
      playerObjectId,
      picked.itemId,
    );

    const totalXp = picked.xpReward + (isNewDiscovery ? FIRST_DISCOVERY_FISH_XP : 0);
    const { player, leveledUp } = await this.gameStateService.grantXp(
      playerObjectId,
      totalXp,
    );

    const quests = await this.questEngine.recordEvents(playerId, [
      {
        playerId,
        type: GameplayEventType.FISH,
        targetId: picked.itemId,
        quantity: 1,
      },
      {
        playerId,
        type: GameplayEventType.COLLECT,
        targetId: picked.itemId,
        quantity: 1,
      },
    ]);
    const inventory = await this.inventoryService.getInventory(playerObjectId);

    return {
      caughtFish: { itemId: picked.itemId, quantity: 1 },
      isNewDiscovery,
      xpGained: totalXp,
      leveledUp,
      forest: this.gameStateService.toForestStateDto(player),
      player: this.gameStateService.toPlayerDto(player),
      inventory,
      quests,
      serverTime: now.toISOString(),
    };
  }
}
