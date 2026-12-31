import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  FarmPlot,
  FarmPlotSchema,
  IdempotencyKey,
  IdempotencyKeySchema,
  Player,
  PlayerItem,
  PlayerItemSchema,
  PlayerQuest,
  PlayerQuestSchema,
  PlayerSchema,
} from './schemas';
import { DatabaseService } from './database.service';

const featureModule = MongooseModule.forFeature([
  { name: Player.name, schema: PlayerSchema },
  { name: FarmPlot.name, schema: FarmPlotSchema },
  { name: PlayerItem.name, schema: PlayerItemSchema },
  { name: PlayerQuest.name, schema: PlayerQuestSchema },
  { name: IdempotencyKey.name, schema: IdempotencyKeySchema },
]);

@Global()
@Module({
  imports: [featureModule],
  providers: [DatabaseService],
  exports: [featureModule, DatabaseService],
})
export class DatabaseModule {}
