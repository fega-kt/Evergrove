import { Global, Module } from '@nestjs/common';
import { GameController } from './game.controller';
import { GameStateService } from './game-state.service';

@Global()
@Module({
  controllers: [GameController],
  providers: [GameStateService],
  exports: [GameStateService],
})
export class GameModule {}
