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
  PlotState,
  type ClearPlotResponseDto,
  type HarvestPlotResponseDto,
  type InventoryItemDto,
  type PlantPlotResponseDto,
} from '@happy-valley/shared';
import { CROPS_BY_ID } from '@happy-valley/game-data';
import {
  FarmPlot,
  Player,
  type FarmPlotDocument,
  type PlayerDocument,
} from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import { InventoryService } from '../inventory/inventory.service';
import { QuestEngineService } from '../story/quest-engine.service';

const CLEAR_XP_REWARD = 5;

@Injectable()
export class FarmService {
  constructor(
    @InjectModel(FarmPlot.name) private readonly farmPlotModel: Model<FarmPlotDocument>,
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    private readonly inventoryService: InventoryService,
    private readonly gameStateService: GameStateService,
    private readonly questEngine: QuestEngineService,
  ) {}

  private assertValidPlotIndex(plotIndex: number): void {
    if (!Number.isInteger(plotIndex) || plotIndex < 0 || plotIndex > 11) {
      throw new BadRequestException('Chỉ số ô đất không hợp lệ.');
    }
  }

  async clearPlot(playerId: string, plotIndex: number): Promise<ClearPlotResponseDto> {
    this.assertValidPlotIndex(plotIndex);
    const playerObjectId = new Types.ObjectId(playerId);

    const updatedPlot = await this.farmPlotModel.findOneAndUpdate(
      { playerId: playerObjectId, plotIndex, state: PlotState.WEEDS },
      { $set: { state: PlotState.EMPTY } },
      { new: true },
    );

    if (!updatedPlot) {
      const existing = await this.farmPlotModel.findOne({ playerId: playerObjectId, plotIndex });
      if (!existing) {
        throw new NotFoundException('Không tìm thấy ô đất.');
      }
      throw new ConflictException('Ô đất này không có cỏ dại để dọn.');
    }

    const droppedItems: InventoryItemDto[] = [
      { itemId: 'wood', quantity: 1 },
      { itemId: 'stone', quantity: 1 },
    ];

    await Promise.all(
      droppedItems.map((drop) =>
        this.inventoryService.addItem(playerObjectId, drop.itemId, drop.quantity),
      ),
    );

    const { player, leveledUp } = await this.gameStateService.grantXp(
      playerObjectId,
      CLEAR_XP_REWARD,
    );

    const quests = await this.questEngine.recordEvents(playerId, [
      { playerId, type: GameplayEventType.CLEAR_PLOT, quantity: 1 },
      ...droppedItems.map((drop) => ({
        playerId,
        type: GameplayEventType.COLLECT,
        targetId: drop.itemId,
        quantity: drop.quantity,
      })),
    ]);
    const inventory = await this.inventoryService.getInventory(playerObjectId);

    return {
      plot: this.gameStateService.toPlotDto(updatedPlot),
      droppedItems,
      xpGained: CLEAR_XP_REWARD,
      leveledUp,
      player: this.gameStateService.toPlayerDto(player),
      inventory,
      quests,
      serverTime: new Date().toISOString(),
    };
  }

  async plantCrop(
    playerId: string,
    plotIndex: number,
    cropId: string,
  ): Promise<PlantPlotResponseDto> {
    this.assertValidPlotIndex(plotIndex);
    const crop = CROPS_BY_ID.get(cropId);
    if (!crop) {
      throw new BadRequestException('Giống cây trồng không tồn tại.');
    }

    const playerObjectId = new Types.ObjectId(playerId);
    const player = await this.playerModel.findById(playerObjectId);
    if (!player) {
      throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
    }
    if (player.level < crop.unlockLevel) {
      throw new ForbiddenException(
        `${crop.name} mở khóa ở cấp ${crop.unlockLevel} (bạn đang ở cấp ${player.level}).`,
      );
    }

    await this.inventoryService.consumeItem(playerObjectId, crop.seedItemId, 1);

    const now = new Date();
    const harvestableAt = new Date(now.getTime() + crop.growthDurationSec * 1000);

    const updatedPlot = await this.farmPlotModel.findOneAndUpdate(
      { playerId: playerObjectId, plotIndex, state: PlotState.EMPTY },
      {
        $set: {
          state: PlotState.GROWING,
          cropId: crop.id,
          plantedAt: now,
          harvestableAt,
        },
      },
      { new: true },
    );

    if (!updatedPlot) {
      await this.inventoryService.addItem(playerObjectId, crop.seedItemId, 1);
      const existing = await this.farmPlotModel.findOne({ playerId: playerObjectId, plotIndex });
      if (!existing) {
        throw new NotFoundException('Không tìm thấy ô đất.');
      }
      throw new ConflictException('Ô đất chưa trống, hãy dọn cỏ hoặc thu hoạch trước.');
    }

    const quests = await this.questEngine.recordEvents(playerId, [
      {
        playerId,
        type: GameplayEventType.PLANT,
        targetId: crop.id,
        quantity: 1,
      },
    ]);
    const inventory = await this.inventoryService.getInventory(playerObjectId);

    return {
      plot: this.gameStateService.toPlotDto(updatedPlot),
      inventory,
      quests,
      serverTime: now.toISOString(),
    };
  }

  async harvestPlot(playerId: string, plotIndex: number): Promise<HarvestPlotResponseDto> {
    this.assertValidPlotIndex(plotIndex);
    const playerObjectId = new Types.ObjectId(playerId);
    const now = new Date();

    const claimedPlot = await this.farmPlotModel.findOneAndUpdate(
      {
        playerId: playerObjectId,
        plotIndex,
        state: PlotState.GROWING,
        harvestableAt: { $lte: now },
      },
      {
        $set: {
          state: PlotState.EMPTY,
          cropId: null,
          plantedAt: null,
          harvestableAt: null,
        },
      },
      { new: false },
    );

    if (!claimedPlot) {
      const existing = await this.farmPlotModel.findOne({ playerId: playerObjectId, plotIndex });
      if (!existing) {
        throw new NotFoundException('Không tìm thấy ô đất.');
      }
      if (existing.state !== PlotState.GROWING) {
        throw new ConflictException('Ô đất này hiện không có cây để thu hoạch.');
      }
      const remainingSec = existing.harvestableAt
        ? Math.max(1, Math.ceil((existing.harvestableAt.getTime() - now.getTime()) / 1000))
        : 1;
      throw new BadRequestException(
        `Cây chưa chín, còn khoảng ${remainingSec} giây nữa mới thu hoạch được.`,
      );
    }

    const crop = claimedPlot.cropId ? CROPS_BY_ID.get(claimedPlot.cropId) : undefined;
    if (!crop) {
      throw new ConflictException('Dữ liệu giống cây trên ô đất không hợp lệ.');
    }

    const harvested: InventoryItemDto = {
      itemId: crop.harvestItemId,
      quantity: crop.harvestQuantity,
    };

    await this.inventoryService.addItem(playerObjectId, harvested.itemId, harvested.quantity);
    const { player, leveledUp } = await this.gameStateService.grantXp(
      playerObjectId,
      crop.xpReward,
    );

    const quests = await this.questEngine.recordEvents(playerId, [
      {
        playerId,
        type: GameplayEventType.HARVEST,
        targetId: crop.id,
        quantity: harvested.quantity,
      },
    ]);
    const inventory = await this.inventoryService.getInventory(playerObjectId);

    return {
      plot: {
        plotIndex: claimedPlot.plotIndex,
        x: claimedPlot.x,
        y: claimedPlot.y,
        state: PlotState.EMPTY,
        cropId: null,
        plantedAt: null,
        harvestableAt: null,
      },
      harvested,
      xpGained: crop.xpReward,
      leveledUp,
      player: this.gameStateService.toPlayerDto(player),
      inventory,
      quests,
      serverTime: now.toISOString(),
    };
  }
}
