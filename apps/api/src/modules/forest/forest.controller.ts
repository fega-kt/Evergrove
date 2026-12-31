import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  FishActionResponseDto,
  ForageActionResponseDto,
} from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ForestService } from './forest.service';

@Controller('forest')
@UseGuards(JwtAuthGuard)
export class ForestController {
  constructor(private readonly forestService: ForestService) {}

  @Post('spots/:spotIndex/forage')
  @HttpCode(HttpStatus.OK)
  forageSpot(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('spotIndex', ParseIntPipe) spotIndex: number,
  ): Promise<ForageActionResponseDto> {
    return this.forestService.forageSpot(user.playerId, spotIndex);
  }

  @Post('fish')
  @HttpCode(HttpStatus.OK)
  fishAtLake(
    @CurrentPlayer() user: AuthenticatedPlayer,
  ): Promise<FishActionResponseDto> {
    return this.forestService.fishAtLake(user.playerId);
  }
}
