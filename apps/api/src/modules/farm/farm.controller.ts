import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  ClearPlotResponseDto,
  HarvestPlotResponseDto,
  PlantPlotResponseDto,
} from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PlantCropDto } from './dto/plant-crop.dto';
import { FarmService } from './farm.service';

@Controller('farm')
@UseGuards(JwtAuthGuard)
export class FarmController {
  constructor(private readonly farmService: FarmService) {}

  @Post('plots/:plotIndex/clear')
  @HttpCode(HttpStatus.OK)
  clearPlot(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('plotIndex', ParseIntPipe) plotIndex: number,
  ): Promise<ClearPlotResponseDto> {
    return this.farmService.clearPlot(user.playerId, plotIndex);
  }

  @Post('plots/:plotIndex/plant')
  @HttpCode(HttpStatus.OK)
  plantCrop(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('plotIndex', ParseIntPipe) plotIndex: number,
    @Body() dto: PlantCropDto,
  ): Promise<PlantPlotResponseDto> {
    return this.farmService.plantCrop(user.playerId, plotIndex, dto.cropId);
  }

  @Post('plots/:plotIndex/harvest')
  @HttpCode(HttpStatus.OK)
  harvestPlot(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('plotIndex', ParseIntPipe) plotIndex: number,
  ): Promise<HarvestPlotResponseDto> {
    return this.farmService.harvestPlot(user.playerId, plotIndex);
  }
}
