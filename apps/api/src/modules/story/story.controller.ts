import {
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  ClaimQuestResponseDto,
  NpcDialogueResponseDto,
} from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DialogueService } from './dialogue.service';
import { QuestEngineService } from './quest-engine.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class StoryController {
  constructor(
    private readonly questEngine: QuestEngineService,
    private readonly dialogueService: DialogueService,
  ) {}

  @Post('quests/:questId/claim')
  @HttpCode(HttpStatus.OK)
  claimQuest(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('questId') questId: string,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<ClaimQuestResponseDto> {
    return this.questEngine.claimQuest(user.playerId, questId, idempotencyKey);
  }

  @Post('story/dialogues/:npcId')
  @HttpCode(HttpStatus.OK)
  talkToNpc(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('npcId') npcId: string,
  ): Promise<NpcDialogueResponseDto> {
    return this.dialogueService.getDialogueForNpc(user.playerId, npcId, true);
  }

  @Get('story/dialogues/:npcId')
  getNpcDialogue(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('npcId') npcId: string,
  ): Promise<NpcDialogueResponseDto> {
    return this.dialogueService.getDialogueForNpc(user.playerId, npcId, false);
  }
}
