import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { RepairBuildingResponseDto } from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { WorldService } from './world.service';

@Controller('world')
@UseGuards(JwtAuthGuard)
export class WorldController {
  constructor(private readonly worldService: WorldService) {}

  @Post('buildings/:buildingId/repair')
  @HttpCode(HttpStatus.OK)
  repairBuilding(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('buildingId') buildingId: string,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<RepairBuildingResponseDto> {
    return this.worldService.repairBuilding(
      user.playerId,
      buildingId,
      idempotencyKey,
    );
  }
}
