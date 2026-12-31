import { Controller, Get } from '@nestjs/common';
import { GAME_DATA, type GameDataBundle } from '@happy-valley/game-data';

@Controller('game-data')
export class GameDataController {
  @Get('catalog')
  getCatalog(): GameDataBundle {
    return GAME_DATA;
  }
}
