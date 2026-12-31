import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  GameplayEventType,
  QuestStatus,
  type NpcDialogueResponseDto,
} from '@happy-valley/shared';
import {
  CHARACTERS_BY_ID,
  GAME_DATA,
  QUESTS_BY_ID,
} from '@happy-valley/game-data';
import { Player, type PlayerDocument } from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import { RelationshipService } from '../relationship/relationship.service';
import { QuestEngineService } from './quest-engine.service';

@Injectable()
export class DialogueService {
  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    private readonly questEngine: QuestEngineService,
    private readonly relationshipService: RelationshipService,
    private readonly gameStateService: GameStateService,
  ) {}

  async getDialogueForNpc(
    playerId: string,
    npcId: string,
    recordTalkEvent: boolean,
  ): Promise<NpcDialogueResponseDto> {
    if (!CHARACTERS_BY_ID.has(npcId)) {
      throw new NotFoundException('Không tìm thấy nhân vật NPC này.');
    }

    const playerObjectId = new Types.ObjectId(playerId);
    const [quests, relationships] = await Promise.all([
      recordTalkEvent
        ? this.questEngine.recordEvents(playerId, [
            {
              playerId,
              type: GameplayEventType.TALK_NPC,
              targetId: npcId,
              quantity: 1,
            },
          ])
        : this.questEngine.getPlayerQuests(playerObjectId),
      recordTalkEvent
        ? this.relationshipService.addPoints(playerObjectId, npcId, 5)
        : this.gameStateService.getRelationships(playerObjectId),
    ]);

    const player = await this.playerModel.findById(playerObjectId).lean();
    const npcDialogues = GAME_DATA.dialogues.filter((d) => d.npcId === npcId);

    // 1. Prefer dialogue tied to an active/completed STORY quest, then SIDE quest
    const activeQuestIds = quests
      .filter((q) => q.status === QuestStatus.ACTIVE || q.status === QuestStatus.COMPLETED)
      .sort((a, b) => {
        const typeA = QUESTS_BY_ID.get(a.questId)?.questType === 'STORY' ? 0 : 1;
        const typeB = QUESTS_BY_ID.get(b.questId)?.questType === 'STORY' ? 0 : 1;
        return typeA - typeB;
      })
      .map((q) => q.questId);

    let chosen = activeQuestIds
      .map((qid) => npcDialogues.find((d) => d.questId === qid))
      .find((d) => Boolean(d));

    // 2. Milestone worldState dialogue
    if (!chosen && player?.worldState) {
      if (player.worldState.festivalHeld) {
        chosen = npcDialogues.find((d) => d.context === 'festival_held');
      }
      if (!chosen && npcId === 'henry' && player.worldState.houseRepaired) {
        chosen = npcDialogues.find((d) => d.context === 'house_repaired');
      } else if (!chosen && npcId === 'mia' && player.worldState.marketRestored) {
        chosen = npcDialogues.find((d) => d.context === 'market_restored');
      } else if (!chosen && npcId === 'luna' && player.worldState.bridgeRepaired) {
        chosen = npcDialogues.find((d) => d.context === 'bridge_repaired');
      }
    }

    // 3. Default NPC greeting fallback
    if (!chosen) {
      chosen =
        npcDialogues.find((d) => d.context === 'default') ?? npcDialogues[0];
    }

    return {
      npcId,
      dialogueId: chosen?.id ?? `dlg_${npcId}_fallback`,
      context: chosen?.context ?? 'default',
      questId: chosen?.questId ?? null,
      lines: chosen?.lines ?? ['Chào bạn, chúc bạn một ngày làm nông thật thư giãn!'],
      quests,
      relationships,
      serverTime: new Date().toISOString(),
    };
  }
}
