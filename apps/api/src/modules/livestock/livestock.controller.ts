import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { LivestockActionResponseDto } from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BuyAnimalDto } from './dto/buy-animal.dto';
import { LivestockService } from './livestock.service';

@Controller('livestock')
@UseGuards(JwtAuthGuard)
export class LivestockController {
  constructor(private readonly livestockService: LivestockService) {}

  @Post('buy')
  @HttpCode(HttpStatus.OK)
  buyAnimal(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Body() dto: BuyAnimalDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<LivestockActionResponseDto> {
    return this.livestockService.buyAnimal(
      user.playerId,
      dto.animalType,
      idempotencyKey,
    );
  }

  @Post(':slotIndex/feed')
  @HttpCode(HttpStatus.OK)
  feedAnimal(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('slotIndex', ParseIntPipe) slotIndex: number,
  ): Promise<LivestockActionResponseDto> {
    return this.livestockService.feedAnimal(user.playerId, slotIndex);
  }

  @Post(':slotIndex/collect')
  @HttpCode(HttpStatus.OK)
  collectProduct(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('slotIndex', ParseIntPipe) slotIndex: number,
  ): Promise<LivestockActionResponseDto> {
    return this.livestockService.collectProduct(user.playerId, slotIndex);
  }
}
