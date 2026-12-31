import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  GameplayEventType,
  type GiftNpcResponseDto,
  type NpcRelationshipDto,
} from '@happy-valley/shared';
import { CHARACTERS_BY_ID, ITEMS_BY_ID } from '@happy-valley/game-data';
import { IdempotencyService } from '../../database/idempotency.service';
import {
  NpcRelationship,
  type NpcRelationshipDocument,
} from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import { InventoryService } from '../inventory/inventory.service';
import { QuestEngineService } from '../story/quest-engine.service';

@Injectable()
export class RelationshipService {
  constructor(
    @InjectModel(NpcRelationship.name)
    private readonly relationshipModel: Model<NpcRelationshipDocument>,
    private readonly gameStateService: GameStateService,
    private readonly inventoryService: InventoryService,
    private readonly questEngine: QuestEngineService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async addPoints(
    playerId: Types.ObjectId,
    npcId: string,
    delta: number,
  ): Promise<NpcRelationshipDto[]> {
    if (delta > 0 && CHARACTERS_BY_ID.has(npcId)) {
      await this.relationshipModel.findOneAndUpdate(
        { playerId, npcId },
        { $inc: { points: delta } },
        { upsert: true, new: true },
      );
    }
    return this.gameStateService.getRelationships(playerId);
  }

  giftNpc(
    playerId: string,
    npcId: string,
    itemId: string,
    idempotencyKey?: string,
  ): Promise<GiftNpcResponseDto> {
    return this.idempotencyService.runIdempotent(
      playerId,
      idempotencyKey,
      `POST /api/relationships/${npcId}/gift`,
      async () => {
        const character = CHARACTERS_BY_ID.get(npcId);
        if (!character) {
          throw new NotFoundException('Không tìm thấy cư dân này.');
        }

        const item = ITEMS_BY_ID.get(itemId);
        if (
          !item ||
          (item.category !== 'CROP' &&
            item.category !== 'ANIMAL_PRODUCT' &&
            item.category !== 'FORAGE' &&
            item.category !== 'FISH' &&
            item.category !== 'CRAFTED')
        ) {
          throw new BadRequestException(
            'Chỉ có thể tặng nông sản, trứng/sữa, thảo mộc rừng, cá tươi hoặc đồ thủ công làm quà.',
          );
        }

        const playerObjectId = new Types.ObjectId(playerId);
        await this.inventoryService.consumeItem(playerObjectId, item.id, 1);

        const isFavorite = character.favoriteItemIds.includes(item.id);
        const pointsGained = isFavorite ? 25 : 12;

        const relationships = await this.addPoints(playerObjectId, npcId, pointsGained);
        const quests = await this.questEngine.recordEvents(playerId, [
          {
            playerId,
            type: GameplayEventType.GIFT_NPC,
            targetId: npcId,
            quantity: 1,
          },
        ]);
        const inventory = await this.inventoryService.getInventory(playerObjectId);

        return {
          npcId,
          itemId: item.id,
          pointsGained,
          isFavorite,
          relationships,
          inventory,
          quests,
          serverTime: new Date().toISOString(),
        };
      },
    );
  }
}
