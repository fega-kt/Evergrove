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
  AnimalState,
  GameplayEventType,
  type InventoryItemDto,
  type LivestockActionResponseDto,
} from '@happy-valley/shared';
import { ANIMALS_BY_ID } from '@happy-valley/game-data';
import { IdempotencyService } from '../../database/idempotency.service';
import {
  Player,
  PlayerAnimal,
  type PlayerAnimalDocument,
  type PlayerDocument,
} from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import { InventoryService } from '../inventory/inventory.service';
import { QuestEngineService } from '../story/quest-engine.service';

const MAX_BARN_SLOTS = 4;

@Injectable()
export class LivestockService {
  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    @InjectModel(PlayerAnimal.name)
    private readonly playerAnimalModel: Model<PlayerAnimalDocument>,
    private readonly inventoryService: InventoryService,
    private readonly gameStateService: GameStateService,
    private readonly questEngine: QuestEngineService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  private async getAnimals(playerId: Types.ObjectId) {
    const docs = await this.playerAnimalModel
      .find({ playerId })
      .sort({ slotIndex: 1 });
    return docs.map((d) => this.gameStateService.toAnimalDto(d));
  }

  buyAnimal(
    playerId: string,
    animalType: string,
    idempotencyKey?: string,
  ): Promise<LivestockActionResponseDto> {
    return this.idempotencyService.runIdempotent(
      playerId,
      idempotencyKey,
      'POST /api/livestock/buy',
      async () => {
        const animalDef = ANIMALS_BY_ID.get(animalType);
        if (!animalDef) {
          throw new BadRequestException('Loại vật nuôi không tồn tại.');
        }

        const playerObjectId = new Types.ObjectId(playerId);
        const existingPlayer = await this.playerModel.findById(playerObjectId);
        if (!existingPlayer) {
          throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
        }
        if (!existingPlayer.worldState?.barnBuilt) {
          throw new BadRequestException(
            'Hãy dựng Chuồng trại chăn nuôi trước khi mua vật nuôi.',
          );
        }
        if (existingPlayer.level < animalDef.unlockLevel) {
          throw new ForbiddenException(
            `${animalDef.name} mở khóa ở cấp ${animalDef.unlockLevel} (bạn đang ở cấp ${existingPlayer.level}).`,
          );
        }

        const currentAnimals = await this.playerAnimalModel
          .find({ playerId: playerObjectId })
          .lean();
        const usedSlots = new Set(currentAnimals.map((a) => a.slotIndex));
        let freeSlot = -1;
        for (let i = 0; i < MAX_BARN_SLOTS; i++) {
          if (!usedSlots.has(i)) {
            freeSlot = i;
            break;
          }
        }
        if (freeSlot === -1) {
          throw new BadRequestException(
            `Chuồng trại đã đầy (tối đa ${MAX_BARN_SLOTS} vật nuôi).`,
          );
        }

        const updatedPlayer = await this.playerModel.findOneAndUpdate(
          { _id: playerObjectId, gold: { $gte: animalDef.buyPrice } },
          { $inc: { gold: -animalDef.buyPrice } },
          { new: true },
        );
        if (!updatedPlayer) {
          throw new BadRequestException(
            `Không đủ vàng để mua ${animalDef.name} (cần ${animalDef.buyPrice}G).`,
          );
        }

        try {
          await this.playerAnimalModel.create({
            playerId: playerObjectId,
            slotIndex: freeSlot,
            animalType: animalDef.id,
            state: AnimalState.HUNGRY,
            fedAt: null,
            readyAt: null,
          });
        } catch {
          await this.playerModel.findByIdAndUpdate(playerObjectId, {
            $inc: { gold: animalDef.buyPrice },
          });
          throw new ConflictException('Ô chuồng vừa được sử dụng, vui lòng thử lại.');
        }

        const [animals, inventory, quests] = await Promise.all([
          this.getAnimals(playerObjectId),
          this.inventoryService.getInventory(playerObjectId),
          this.questEngine.getPlayerQuests(playerObjectId),
        ]);

        return {
          animals,
          player: this.gameStateService.toPlayerDto(updatedPlayer),
          inventory,
          quests,
          serverTime: new Date().toISOString(),
        };
      },
    );
  }

  async feedAnimal(
    playerId: string,
    slotIndex: number,
  ): Promise<LivestockActionResponseDto> {
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_BARN_SLOTS) {
      throw new BadRequestException('Chỉ số ô chuồng không hợp lệ.');
    }

    const playerObjectId = new Types.ObjectId(playerId);
    const existing = await this.playerAnimalModel.findOne({
      playerId: playerObjectId,
      slotIndex,
    });
    if (!existing) {
      throw new NotFoundException('Không có vật nuôi nào ở ô chuồng này.');
    }
    if (existing.state !== AnimalState.HUNGRY) {
      throw new ConflictException('Vật nuôi này đã được cho ăn và đang sản xuất.');
    }

    const animalDef = ANIMALS_BY_ID.get(existing.animalType);
    if (!animalDef) {
      throw new ConflictException('Dữ liệu vật nuôi không hợp lệ.');
    }

    await this.inventoryService.consumeItem(
      playerObjectId,
      animalDef.feedItemId,
      animalDef.feedQuantity,
    );

    const now = new Date();
    const readyAt = new Date(now.getTime() + animalDef.productionDurationSec * 1000);

    const updated = await this.playerAnimalModel.findOneAndUpdate(
      { playerId: playerObjectId, slotIndex, state: AnimalState.HUNGRY },
      {
        $set: {
          state: AnimalState.PRODUCING,
          fedAt: now,
          readyAt,
        },
      },
      { new: true },
    );

    if (!updated) {
      await this.inventoryService.addItem(
        playerObjectId,
        animalDef.feedItemId,
        animalDef.feedQuantity,
      );
      throw new ConflictException('Vật nuôi này đã được cho ăn rồi.');
    }

    const [player, animals, inventory, quests] = await Promise.all([
      this.playerModel.findById(playerObjectId),
      this.getAnimals(playerObjectId),
      this.inventoryService.getInventory(playerObjectId),
      this.questEngine.getPlayerQuests(playerObjectId),
    ]);

    if (!player) {
      throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
    }

    return {
      animals,
      player: this.gameStateService.toPlayerDto(player),
      inventory,
      quests,
      serverTime: now.toISOString(),
    };
  }

  async collectProduct(
    playerId: string,
    slotIndex: number,
  ): Promise<LivestockActionResponseDto> {
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_BARN_SLOTS) {
      throw new BadRequestException('Chỉ số ô chuồng không hợp lệ.');
    }

    const playerObjectId = new Types.ObjectId(playerId);
    const now = new Date();

    const claimed = await this.playerAnimalModel.findOneAndUpdate(
      {
        playerId: playerObjectId,
        slotIndex,
        state: AnimalState.PRODUCING,
        readyAt: { $lte: now },
      },
      {
        $set: {
          state: AnimalState.HUNGRY,
          fedAt: null,
          readyAt: null,
        },
      },
      { new: false },
    );

    if (!claimed) {
      const existing = await this.playerAnimalModel.findOne({
        playerId: playerObjectId,
        slotIndex,
      });
      if (!existing) {
        throw new NotFoundException('Không có vật nuôi nào ở ô chuồng này.');
      }
      if (existing.state !== AnimalState.PRODUCING) {
        throw new ConflictException('Vật nuôi đang đói, hãy cho ăn trước.');
      }
      const remaining = existing.readyAt
        ? Math.max(1, Math.ceil((existing.readyAt.getTime() - now.getTime()) / 1000))
        : 1;
      throw new BadRequestException(
        `Sản phẩm chưa sẵn sàng, còn khoảng ${remaining} giây nữa.`,
      );
    }

    const animalDef = ANIMALS_BY_ID.get(claimed.animalType);
    if (!animalDef) {
      throw new ConflictException('Dữ liệu vật nuôi không hợp lệ.');
    }

    const collected: InventoryItemDto = {
      itemId: animalDef.produceItemId,
      quantity: animalDef.produceQuantity,
    };

    await this.inventoryService.addItem(
      playerObjectId,
      collected.itemId,
      collected.quantity,
    );
    const { player, leveledUp } = await this.gameStateService.grantXp(
      playerObjectId,
      animalDef.xpReward,
    );

    const quests = await this.questEngine.recordEvents(playerId, [
      {
        playerId,
        type: GameplayEventType.COLLECT_ANIMAL,
        targetId: collected.itemId,
        quantity: collected.quantity,
      },
      {
        playerId,
        type: GameplayEventType.COLLECT,
        targetId: collected.itemId,
        quantity: collected.quantity,
      },
    ]);

    const [animals, inventory] = await Promise.all([
      this.getAnimals(playerObjectId),
      this.inventoryService.getInventory(playerObjectId),
    ]);

    return {
      animals,
      player: this.gameStateService.toPlayerDto(player),
      inventory,
      quests,
      collected,
      xpGained: animalDef.xpReward,
      leveledUp,
      serverTime: now.toISOString(),
    };
  }
}
