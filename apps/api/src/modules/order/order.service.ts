import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  GameplayEventType,
  type OrderActionResponseDto,
} from '@happy-valley/shared';
import { ITEMS_BY_ID } from '@happy-valley/game-data';
import { IdempotencyService } from '../../database/idempotency.service';
import {
  Player,
  PlayerOrder,
  type PlayerDocument,
  type PlayerOrderDocument,
} from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import { InventoryService } from '../inventory/inventory.service';
import { RelationshipService } from '../relationship/relationship.service';
import { QuestEngineService } from '../story/quest-engine.service';

@Injectable()
export class OrderService {
  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    @InjectModel(PlayerOrder.name)
    private readonly playerOrderModel: Model<PlayerOrderDocument>,
    private readonly gameStateService: GameStateService,
    private readonly inventoryService: InventoryService,
    private readonly relationshipService: RelationshipService,
    private readonly questEngine: QuestEngineService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  private assertValidSlot(slotIndex: number): void {
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 2) {
      throw new BadRequestException('Chỉ số đơn hàng không hợp lệ (0..2).');
    }
  }

  deliverOrder(
    playerId: string,
    slotIndex: number,
    idempotencyKey?: string,
  ): Promise<OrderActionResponseDto> {
    return this.idempotencyService.runIdempotent(
      playerId,
      idempotencyKey,
      `POST /api/orders/${slotIndex}/deliver`,
      async () => {
        this.assertValidSlot(slotIndex);
        const playerObjectId = new Types.ObjectId(playerId);

        const [player, order] = await Promise.all([
          this.playerModel.findById(playerObjectId),
          this.playerOrderModel.findOne({ playerId: playerObjectId, slotIndex }),
        ]);

        if (!player) {
          throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
        }
        if (!order) {
          throw new NotFoundException('Không tìm thấy đơn hàng ở vị trí này.');
        }

        // Pre-validate all required items before mutating inventory
        const currentInv = await this.inventoryService.getInventory(playerObjectId);
        const ownedMap = new Map(currentInv.map((i) => [i.itemId, i.quantity]));
        for (const req of order.items) {
          const owned = ownedMap.get(req.itemId) ?? 0;
          if (owned < req.quantity) {
            const name = ITEMS_BY_ID.get(req.itemId)?.name ?? req.itemId;
            throw new BadRequestException(
              `Thiếu ${name} để giao đơn (cần ${req.quantity}, hiện có ${owned}).`,
            );
          }
        }

        // Consume required items with full rollback safety
        const consumed: { itemId: string; quantity: number }[] = [];
        try {
          for (const req of order.items) {
            await this.inventoryService.consumeItem(
              playerObjectId,
              req.itemId,
              req.quantity,
            );
            consumed.push(req);
          }
        } catch (error) {
          for (const item of consumed) {
            await this.inventoryService.addItem(playerObjectId, item.itemId, item.quantity);
          }
          throw error;
        }

        // Atomically replace this exact order version (matching updatedAt) so concurrent delivery cannot double-claim
        const nextTemplate = this.gameStateService.buildOrderTemplate(
          slotIndex,
          player.level,
          player.worldState,
        );
        const replaced = await this.playerOrderModel.findOneAndUpdate(
          {
            _id: order._id,
            title: order.title,
            rewardGold: order.rewardGold,
          },
          { $set: nextTemplate },
          { new: true },
        );

        if (!replaced) {
          for (const item of consumed) {
            await this.inventoryService.addItem(playerObjectId, item.itemId, item.quantity);
          }
          throw new ConflictException('Đơn hàng này vừa được giao hoặc làm mới rồi.');
        }

        await this.playerModel.findByIdAndUpdate(playerObjectId, {
          $inc: { gold: order.rewardGold },
        });
        const { player: updatedPlayer, leveledUp } = await this.gameStateService.grantXp(
          playerObjectId,
          order.rewardXp,
        );

        const relationships = await this.relationshipService.addPoints(
          playerObjectId,
          order.customerNpcId,
          order.rewardFriendship,
        );

        const quests = await this.questEngine.recordEvents(playerId, [
          {
            playerId,
            type: GameplayEventType.DELIVER_ORDER,
            targetId: order.customerNpcId,
            quantity: 1,
          },
        ]);

        const [orders, inventory] = await Promise.all([
          this.gameStateService.ensurePlayerOrders(updatedPlayer),
          this.inventoryService.getInventory(playerObjectId),
        ]);

        return {
          orders,
          player: this.gameStateService.toPlayerDto(updatedPlayer),
          inventory,
          quests,
          relationships,
          deliveredGold: order.rewardGold,
          xpGained: order.rewardXp,
          leveledUp,
          serverTime: new Date().toISOString(),
        };
      },
    );
  }

  async refreshOrder(
    playerId: string,
    slotIndex: number,
  ): Promise<OrderActionResponseDto> {
    this.assertValidSlot(slotIndex);
    const playerObjectId = new Types.ObjectId(playerId);
    const player = await this.playerModel.findById(playerObjectId);
    if (!player) {
      throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
    }

    const nextTemplate = this.gameStateService.buildOrderTemplate(
      slotIndex,
      player.level,
      player.worldState,
    );

    await this.playerOrderModel.findOneAndUpdate(
      { playerId: playerObjectId, slotIndex },
      { $set: { playerId: playerObjectId, slotIndex, ...nextTemplate } },
      { upsert: true, new: true },
    );

    const [orders, inventory, quests, relationships] = await Promise.all([
      this.gameStateService.ensurePlayerOrders(player),
      this.inventoryService.getInventory(playerObjectId),
      this.questEngine.getPlayerQuests(playerObjectId),
      this.gameStateService.getRelationships(playerObjectId),
    ]);

    return {
      orders,
      player: this.gameStateService.toPlayerDto(player),
      inventory,
      quests,
      relationships,
      serverTime: new Date().toISOString(),
    };
  }
}
