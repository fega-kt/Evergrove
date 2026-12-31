import { Controller, Get, UseGuards } from '@nestjs/common';
import type { GameStateSnapshotDto } from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GameStateService } from './game-state.service';

@Controller('game')
@UseGuards(JwtAuthGuard)
export class GameController {
  constructor(private readonly gameStateService: GameStateService) {}

  @Get('state')
  getState(@CurrentPlayer() user: AuthenticatedPlayer): Promise<GameStateSnapshotDto> {
    return this.gameStateService.getSnapshot(user.playerId);
  }
}
