import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  FarmPlot,
  FarmPlotSchema,
  IdempotencyKey,
  IdempotencyKeySchema,
  NpcRelationship,
  NpcRelationshipSchema,
  Player,
  PlayerAnimal,
  PlayerAnimalSchema,
  PlayerFeature,
  PlayerFeatureSchema,
  PlayerItem,
  PlayerItemSchema,
  PlayerOrder,
  PlayerOrderSchema,
  PlayerQuest,
  PlayerQuestSchema,
  PlayerSchema,
} from './schemas';
import { DatabaseService } from './database.service';
import { IdempotencyService } from './idempotency.service';

const featureModule = MongooseModule.forFeature([
  { name: Player.name, schema: PlayerSchema },
  { name: FarmPlot.name, schema: FarmPlotSchema },
  { name: PlayerItem.name, schema: PlayerItemSchema },
  { name: PlayerQuest.name, schema: PlayerQuestSchema },
  { name: IdempotencyKey.name, schema: IdempotencyKeySchema },
  { name: PlayerAnimal.name, schema: PlayerAnimalSchema },
  { name: PlayerOrder.name, schema: PlayerOrderSchema },
  { name: NpcRelationship.name, schema: NpcRelationshipSchema },
  { name: PlayerFeature.name, schema: PlayerFeatureSchema },
]);

@Global()
@Module({
  imports: [featureModule],
  providers: [DatabaseService, IdempotencyService],
  exports: [featureModule, DatabaseService, IdempotencyService],
})
export class DatabaseModule {}
