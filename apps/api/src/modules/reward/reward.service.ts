import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import type { QuestRewardDef } from '@happy-valley/game-data';
import { Player, type PlayerDocument } from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import { InventoryService } from '../inventory/inventory.service';

@Injectable()
export class RewardService {
  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    private readonly inventoryService: InventoryService,
    private readonly gameStateService: GameStateService,
  ) {}

  async grantRewards(
    playerId: Types.ObjectId,
    rewards: QuestRewardDef,
  ): Promise<{ player: PlayerDocument; leveledUp: boolean }> {
    const updateOps: Record<string, unknown> = {};

    if (rewards.gold > 0) {
      updateOps.$inc = { gold: rewards.gold };
    }

    if (rewards.unlockFeatures.length > 0) {
      const setFields: Record<string, unknown> = {};
      for (const feature of rewards.unlockFeatures) {
        setFields[`worldState.flags.${feature}`] = true;
        if (feature === 'chapter_02_village') {
          setFields['worldState.villageUnlocked'] = true;
        }
        if (feature === 'resident_jack_return') {
          setFields['worldState.jackReturned'] = true;
        }
      }
      updateOps.$set = setFields;

      if (rewards.unlockFeatures.includes('chapter_02_village')) {
        updateOps.$addToSet = { 'worldState.unlockedZones': 'village' };
      }
    }

    if (Object.keys(updateOps).length > 0) {
      await this.playerModel.findByIdAndUpdate(playerId, updateOps);
    }

    for (const item of rewards.items) {
      await this.inventoryService.addItem(playerId, item.itemId, item.quantity);
    }

    if (rewards.exp > 0) {
      return this.gameStateService.grantXp(playerId, rewards.exp);
    }

    const player = await this.playerModel.findById(playerId);
    if (!player) {
      throw new NotFoundException('Không tìm thấy hồ sơ người chơi.');
    }
    return { player, leveledUp: false };
  }
}
