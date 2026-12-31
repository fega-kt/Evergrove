import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type ClientSession, type Model } from 'mongoose';
import type { InventoryItemDto } from '@happy-valley/shared';
import { ITEMS_BY_ID } from '@happy-valley/game-data';
import { PlayerItem, type PlayerItemDocument } from '../../database/schemas';

@Injectable()
export class InventoryService {
  constructor(
    @InjectModel(PlayerItem.name)
    private readonly playerItemModel: Model<PlayerItemDocument>,
  ) {}

  async getInventory(playerId: Types.ObjectId): Promise<InventoryItemDto[]> {
    const docs = await this.playerItemModel
      .find({ playerId, quantity: { $gt: 0 } })
      .sort({ itemId: 1 });

    return docs.map((doc) => ({
      itemId: doc.itemId,
      quantity: doc.quantity,
    }));
  }

  async addItem(
    playerId: Types.ObjectId,
    itemId: string,
    quantity: number,
    session?: ClientSession,
  ): Promise<void> {
    if (quantity <= 0) return;

    await this.playerItemModel.findOneAndUpdate(
      { playerId, itemId },
      { $inc: { quantity } },
      { upsert: true, new: true, session },
    );
  }

  async consumeItem(
    playerId: Types.ObjectId,
    itemId: string,
    quantity: number,
    session?: ClientSession,
  ): Promise<void> {
    if (quantity <= 0) {
      throw new BadRequestException('Số lượng vật phẩm phải lớn hơn 0.');
    }

    const updated = await this.playerItemModel.findOneAndUpdate(
      { playerId, itemId, quantity: { $gte: quantity } },
      { $inc: { quantity: -quantity } },
      { new: true, session },
    );

    if (!updated) {
      const itemName = ITEMS_BY_ID.get(itemId)?.name ?? itemId;
      throw new BadRequestException(`Không đủ ${itemName} trong kho (cần ${quantity}).`);
    }
  }
}
