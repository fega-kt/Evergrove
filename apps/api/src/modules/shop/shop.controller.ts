import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { ShopTradeResponseDto } from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TradeItemDto } from './dto/trade-item.dto';
import { ShopService } from './shop.service';

@Controller('shop')
@UseGuards(JwtAuthGuard)
export class ShopController {
  constructor(private readonly shopService: ShopService) {}

  @Post('buy')
  @HttpCode(HttpStatus.OK)
  buyItem(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Body() dto: TradeItemDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<ShopTradeResponseDto> {
    return this.shopService.buyItem(
      user.playerId,
      dto.itemId,
      dto.quantity,
      idempotencyKey,
    );
  }

  @Post('sell')
  @HttpCode(HttpStatus.OK)
  sellItem(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Body() dto: TradeItemDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<ShopTradeResponseDto> {
    return this.shopService.sellItem(
      user.playerId,
      dto.itemId,
      dto.quantity,
      idempotencyKey,
    );
  }
}
