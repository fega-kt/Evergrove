import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import type {
  AutoFarmConfigDto,
  AutoFarmCropStrategy,
  AutoFarmRunResponseDto,
} from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AutoFarmService } from './auto-farm.service';

class AutoFarmRunDto {
  @IsOptional()
  @IsString()
  preferredCropId?: string;
}

class AutoFarmModulesPatchDto {
  @IsOptional()
  @IsBoolean()
  farm?: boolean;

  @IsOptional()
  @IsBoolean()
  livestock?: boolean;

  @IsOptional()
  @IsBoolean()
  forest?: boolean;

  @IsOptional()
  @IsBoolean()
  mountain?: boolean;

  @IsOptional()
  @IsBoolean()
  orders?: boolean;

  @IsOptional()
  @IsBoolean()
  craft?: boolean;

  @IsOptional()
  @IsBoolean()
  claimRewards?: boolean;

  @IsOptional()
  @IsBoolean()
  upgrades?: boolean;

  @IsOptional()
  @IsBoolean()
  buyAnimals?: boolean;

  @IsOptional()
  @IsBoolean()
  socialQuests?: boolean;
}

class UpdateAutoFarmConfigDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => AutoFarmModulesPatchDto)
  enabledModules?: AutoFarmModulesPatchDto;

  @IsOptional()
  @IsIn(['QUEST_FIRST', 'MAX_PROFIT', 'MAX_XP', 'FEED_ANIMALS', 'FIXED'])
  cropStrategy?: AutoFarmCropStrategy;

  @IsOptional()
  @IsString()
  fixedCropId?: string;

  @IsOptional()
  @IsBoolean()
  autoBuySeeds?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(50_000)
  minGoldReserve?: number;

  @IsOptional()
  @IsBoolean()
  autoSellSurplus?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  keepStockPerItem?: number;

  @IsOptional()
  @IsBoolean()
  autoRefreshStuckOrders?: boolean;

  @IsOptional()
  @IsIn([3, 5, 10])
  intervalSec?: 3 | 5 | 10;
}

@Controller('game')
@UseGuards(JwtAuthGuard)
export class AutoFarmController {
  constructor(private readonly autoFarmService: AutoFarmService) {}

  @Get('auto-farm/config')
  getConfig(
    @CurrentPlayer() user: AuthenticatedPlayer,
  ): Promise<AutoFarmConfigDto> {
    return this.autoFarmService.getConfig(user.playerId);
  }

  @Patch('auto-farm/config')
  @HttpCode(HttpStatus.OK)
  updateConfig(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Body() dto: UpdateAutoFarmConfigDto,
  ): Promise<AutoFarmConfigDto> {
    return this.autoFarmService.saveConfig(
      user.playerId,
      dto as Partial<AutoFarmConfigDto>,
    );
  }

  @Post('auto-farm-run')
  @HttpCode(HttpStatus.OK)
  runCycle(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Body() dto: AutoFarmRunDto,
  ): Promise<AutoFarmRunResponseDto> {
    return this.autoFarmService.runCycle(user.playerId, dto?.preferredCropId);
  }
}
