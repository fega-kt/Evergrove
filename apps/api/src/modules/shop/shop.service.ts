import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  GameplayEventType,
  type GameplayEventPayload,
  type ShopTradeResponseDto,
} from '@happy-valley/shared';
import { ITEMS_BY_ID } from '@happy-valley/game-data';
import { IdempotencyService } from '../../database/idempotency.service';
import { Player, type PlayerDocument } from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import { InventoryService } from '../inventory/inventory.service';
import { QuestEngineService } from '../story/quest-engine.service';

@Injectable()
export class ShopService {
  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    private readonly inventoryService: InventoryService,
    private readonly gameStateService: GameStateService,
    private readonly questEngine: QuestEngineService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  buyItem(
    playerId: string,
    itemId: string,
    quantity: number,
    idempotencyKey?: string,
  ): Promise<ShopTradeResponseDto> {
    return this.idempotencyService.runIdempotent(
      playerId,
      idempotencyKey,
      'POST /api/shop/buy',
      async () => {
        const item = ITEMS_BY_ID.get(itemId);
        if (!item || item.buyPrice === null) {
          throw new BadRequestException('Vật phẩm này không bán trong cửa hàng.');
        }

        const playerObjectId = new Types.ObjectId(playerId);
        const existingPlayer = await this.playerModel.findById(playerObjectId);
        if (!existingPlayer) {
          throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
        }
        if (existingPlayer.level < item.unlockLevel) {
          throw new ForbiddenException(
            `${item.name} mở khóa ở cấp ${item.unlockLevel} (bạn đang ở cấp ${existingPlayer.level}).`,
          );
        }

        const totalGold = item.buyPrice * quantity;
        const updatedPlayer = await this.playerModel.findOneAndUpdate(
          { _id: playerObjectId, gold: { $gte: totalGold } },
          { $inc: { gold: -totalGold } },
          { new: true },
        );

        if (!updatedPlayer) {
          throw new BadRequestException(
            `Không đủ vàng để mua ${quantity} ${item.name} (cần ${totalGold}G).`,
          );
        }

        await this.inventoryService.addItem(playerObjectId, item.id, quantity);

        const events: GameplayEventPayload[] = [
          {
            playerId,
            type: GameplayEventType.BUY,
            targetId: item.id,
            quantity,
          },
        ];
        if (item.category === 'MATERIAL') {
          events.push({
            playerId,
            type: GameplayEventType.COLLECT,
            targetId: item.id,
            quantity,
          });
        }

        const quests = await this.questEngine.recordEvents(playerId, events);
        const inventory = await this.inventoryService.getInventory(playerObjectId);

        return {
          itemId: item.id,
          quantity,
          totalGold,
          player: this.gameStateService.toPlayerDto(updatedPlayer),
          inventory,
          quests,
          serverTime: new Date().toISOString(),
        };
      },
    );
  }

  sellItem(
    playerId: string,
    itemId: string,
    quantity: number,
    idempotencyKey?: string,
  ): Promise<ShopTradeResponseDto> {
    return this.idempotencyService.runIdempotent(
      playerId,
      idempotencyKey,
      'POST /api/shop/sell',
      async () => {
        const item = ITEMS_BY_ID.get(itemId);
        if (!item || item.sellPrice === null) {
          throw new BadRequestException('Vật phẩm này không thể bán.');
        }

        const playerObjectId = new Types.ObjectId(playerId);
        await this.inventoryService.consumeItem(playerObjectId, item.id, quantity);

        const totalGold = item.sellPrice * quantity;
        const updatedPlayer = await this.playerModel.findByIdAndUpdate(
          playerObjectId,
          { $inc: { gold: totalGold } },
          { new: true },
        );

        if (!updatedPlayer) {
          throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
        }

        const quests = await this.questEngine.recordEvents(playerId, [
          {
            playerId,
            type: GameplayEventType.SELL,
            targetId: item.id,
            quantity,
            metadata: { category: item.category },
          },
        ]);
        const inventory = await this.inventoryService.getInventory(playerObjectId);

        return {
          itemId: item.id,
          quantity,
          totalGold,
          player: this.gameStateService.toPlayerDto(updatedPlayer),
          inventory,
          quests,
          serverTime: new Date().toISOString(),
        };
      },
    );
  }
}
