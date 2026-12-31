import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { GiftNpcResponseDto } from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GiftNpcDto } from './dto/gift-npc.dto';
import { RelationshipService } from './relationship.service';

@Controller('relationships')
@UseGuards(JwtAuthGuard)
export class RelationshipController {
  constructor(private readonly relationshipService: RelationshipService) {}

  @Post(':npcId/gift')
  @HttpCode(HttpStatus.OK)
  giftNpc(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('npcId') npcId: string,
    @Body() dto: GiftNpcDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<GiftNpcResponseDto> {
    return this.relationshipService.giftNpc(
      user.playerId,
      npcId,
      dto.itemId,
      idempotencyKey,
    );
  }
}
