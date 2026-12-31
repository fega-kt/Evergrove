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
  type RepairBuildingResponseDto,
} from '@happy-valley/shared';
import { BUILDINGS_BY_ID, ITEMS_BY_ID } from '@happy-valley/game-data';
import { IdempotencyService } from '../../database/idempotency.service';
import { Player, type PlayerDocument } from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import { InventoryService } from '../inventory/inventory.service';
import { QuestEngineService } from '../story/quest-engine.service';

@Injectable()
export class WorldService {
  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    private readonly inventoryService: InventoryService,
    private readonly gameStateService: GameStateService,
    private readonly questEngine: QuestEngineService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  repairBuilding(
    playerId: string,
    buildingId: string,
    idempotencyKey?: string,
  ): Promise<RepairBuildingResponseDto> {
    return this.idempotencyService.runIdempotent(
      playerId,
      idempotencyKey,
      `POST /api/world/buildings/${buildingId}/repair`,
      async () => {
        const building = BUILDINGS_BY_ID.get(buildingId);
        if (!building) {
          throw new NotFoundException('Công trình không tồn tại.');
        }

        const playerObjectId = new Types.ObjectId(playerId);
        const existingPlayer = await this.playerModel.findById(playerObjectId);
        if (!existingPlayer) {
          throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
        }

        if (existingPlayer.worldState?.[building.worldFlagKey]) {
          throw new ConflictException(`${building.name} đã được khôi phục rồi.`);
        }

        if (existingPlayer.level < building.requiredLevel) {
          throw new ForbiddenException(
            `${building.name} yêu cầu cấp ${building.requiredLevel} (bạn đang ở cấp ${existingPlayer.level}).`,
          );
        }

        if (existingPlayer.gold < building.costGold) {
          throw new BadRequestException(
            `Không đủ vàng để sửa ${building.name} (cần ${building.costGold}G).`,
          );
        }

        // Pre-validate inventory before mutating anything
        const currentInv = await this.inventoryService.getInventory(playerObjectId);
        const ownedMap = new Map(currentInv.map((i) => [i.itemId, i.quantity]));
        for (const cost of building.costItems) {
          const owned = ownedMap.get(cost.itemId) ?? 0;
          if (owned < cost.quantity) {
            const name = ITEMS_BY_ID.get(cost.itemId)?.name ?? cost.itemId;
            throw new BadRequestException(
              `Thiếu vật liệu để sửa ${building.name}: cần ${cost.quantity} ${name} (hiện có ${owned}).`,
            );
          }
        }

        // Consume items atomically with rollback safety
        const consumed: { itemId: string; quantity: number }[] = [];
        try {
          for (const cost of building.costItems) {
            await this.inventoryService.consumeItem(
              playerObjectId,
              cost.itemId,
              cost.quantity,
            );
            consumed.push(cost);
          }
        } catch (error) {
          for (const item of consumed) {
            await this.inventoryService.addItem(playerObjectId, item.itemId, item.quantity);
          }
          throw error;
        }

        // Atomically deduct gold and flip worldState flag exactly once
        const setFields: Record<string, unknown> = {
          [`worldState.${building.worldFlagKey}`]: true,
        };
        if (building.unlocksFeature) {
          setFields[`worldState.flags.${building.unlocksFeature}`] = true;
        }
        if (building.id === 'forest_bridge') {
          setFields['worldState.forestUnlocked'] = true;
        }
        if (building.id === 'blacksmith_forge') {
          setFields['worldState.mountainUnlocked'] = true;
        }

        const updateDoc: Record<string, unknown> = {
          $inc: { gold: -building.costGold },
          $set: setFields,
        };
        if (building.id === 'forest_bridge') {
          updateDoc.$addToSet = {
            'worldState.unlockedZones': { $each: ['forest', 'forest_lake'] },
          };
        } else if (building.id === 'blacksmith_forge') {
          updateDoc.$addToSet = {
            'worldState.unlockedZones': 'mountain',
          };
        } else if (building.id === 'festival_stage') {
          updateDoc.$addToSet = {
            'worldState.unlockedZones': 'festival',
          };
        }

        const updatedPlayer = await this.playerModel.findOneAndUpdate(
          {
            _id: playerObjectId,
            [`worldState.${building.worldFlagKey}`]: { $ne: true },
            gold: { $gte: building.costGold },
          },
          updateDoc,
          { new: true },
        );

        if (!updatedPlayer) {
          // Roll back consumed materials if concurrent repair or gold change raced us
          for (const item of consumed) {
            await this.inventoryService.addItem(playerObjectId, item.itemId, item.quantity);
          }
          throw new ConflictException(
            `Không thể hoàn tất sửa ${building.name} (có thể đã được sửa hoặc số dư vừa thay đổi).`,
          );
        }

        const quests = await this.questEngine.recordEvents(playerId, [
          {
            playerId,
            type: GameplayEventType.REPAIR,
            targetId: building.id,
            quantity: 1,
          },
        ]);
        const inventory = await this.inventoryService.getInventory(playerObjectId);

        return {
          buildingId: building.id,
          player: this.gameStateService.toPlayerDto(updatedPlayer),
          inventory,
          quests,
          serverTime: new Date().toISOString(),
        };
      },
    );
  }
}
