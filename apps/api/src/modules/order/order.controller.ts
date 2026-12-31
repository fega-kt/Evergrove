import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { OrderActionResponseDto } from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrderService } from './order.service';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post(':slotIndex/deliver')
  @HttpCode(HttpStatus.OK)
  deliverOrder(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('slotIndex', ParseIntPipe) slotIndex: number,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<OrderActionResponseDto> {
    return this.orderService.deliverOrder(user.playerId, slotIndex, idempotencyKey);
  }

  @Post(':slotIndex/refresh')
  @HttpCode(HttpStatus.OK)
  refreshOrder(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('slotIndex', ParseIntPipe) slotIndex: number,
  ): Promise<OrderActionResponseDto> {
    return this.orderService.refreshOrder(user.playerId, slotIndex);
  }
}
