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
      const zonesToUnlock: string[] = [];
      for (const feature of rewards.unlockFeatures) {
        setFields[`worldState.flags.${feature}`] = true;
        if (feature === 'chapter_02_village') {
          setFields['worldState.villageUnlocked'] = true;
          zonesToUnlock.push('village');
        }
        if (feature === 'resident_jack_return') {
          setFields['worldState.jackReturned'] = true;
        }
        if (feature === 'chapter_03_forest') {
          setFields['worldState.forestUnlocked'] = true;
          zonesToUnlock.push('forest');
        }
        if (feature === 'fishing_lake') {
          zonesToUnlock.push('forest_lake');
        }
        if (feature === 'chapter_04_mountain' || feature === 'mountain_mining') {
          setFields['worldState.mountainUnlocked'] = true;
          zonesToUnlock.push('mountain');
        }
        if (feature === 'harvest_festival_live') {
          setFields['worldState.festivalHeld'] = true;
          zonesToUnlock.push('festival');
        }
      }
      updateOps.$set = setFields;

      if (zonesToUnlock.length > 0) {
        updateOps.$addToSet = { 'worldState.unlockedZones': { $each: zonesToUnlock } };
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
