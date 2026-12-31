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
import { IsString, MinLength } from 'class-validator';
import type {
  ClaimAchievementResponseDto,
  ClaimDailyQuestResponseDto,
  CraftActionResponseDto,
  MineActionResponseDto,
  ToggleDecorationResponseDto,
  ToolUpgradeResponseDto,
} from '@happy-valley/shared';
import { CurrentPlayer, type AuthenticatedPlayer } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MountainService } from './mountain.service';

class CraftRecipeDto {
  @IsString()
  @MinLength(1)
  recipeId!: string;
}

@Controller()
@UseGuards(JwtAuthGuard)
export class MountainController {
  constructor(private readonly mountainService: MountainService) {}

  @Post('mountain/mine/:nodeIndex')
  @HttpCode(HttpStatus.OK)
  mineNode(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('nodeIndex', ParseIntPipe) nodeIndex: number,
  ): Promise<MineActionResponseDto> {
    return this.mountainService.mineNode(user.playerId, nodeIndex);
  }

  @Post('mountain/craft')
  @HttpCode(HttpStatus.OK)
  craftRecipe(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Body() dto: CraftRecipeDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<CraftActionResponseDto> {
    return this.mountainService.craftRecipe(user.playerId, dto.recipeId, idempotencyKey);
  }

  @Post('mountain/tools/upgrade')
  @HttpCode(HttpStatus.OK)
  upgradeTool(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<ToolUpgradeResponseDto> {
    return this.mountainService.upgradeTool(user.playerId, idempotencyKey);
  }

  @Post('festival/decorations/:decorationId/toggle')
  @HttpCode(HttpStatus.OK)
  toggleDecoration(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('decorationId') decorationId: string,
  ): Promise<ToggleDecorationResponseDto> {
    return this.mountainService.toggleDecoration(user.playerId, decorationId);
  }

  @Post('festival/achievements/:achievementId/claim')
  @HttpCode(HttpStatus.OK)
  claimAchievement(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('achievementId') achievementId: string,
  ): Promise<ClaimAchievementResponseDto> {
    return this.mountainService.claimAchievement(user.playerId, achievementId);
  }

  @Post('festival/daily/:dailyId/claim')
  @HttpCode(HttpStatus.OK)
  claimDailyQuest(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Param('dailyId') dailyId: string,
  ): Promise<ClaimDailyQuestResponseDto> {
    return this.mountainService.claimDailyQuest(user.playerId, dailyId);
  }
}
