import { Controller, Get } from '@nestjs/common';
import { GAME_DATA } from '@happy-valley/game-data';
import type { HealthResponseDto } from '@happy-valley/shared';
import { DatabaseService } from '../../database/database.service';

@Controller('health')
export class HealthController {
  constructor(private readonly databaseService: DatabaseService) {}

  @Get()
  getHealth(): HealthResponseDto {
    const db = this.databaseService.getStatus();
    return {
      status: db.connected ? 'ok' : 'degraded',
      service: 'happy-valley-api',
      serverTime: new Date().toISOString(),
      database: db,
      gameData: {
        crops: GAME_DATA.crops.length,
        items: GAME_DATA.items.length,
        animals: GAME_DATA.animals.length,
        chapters: GAME_DATA.chapters.length,
        quests: GAME_DATA.quests.length,
        characters: GAME_DATA.characters.length,
      },
    };
  }
}
