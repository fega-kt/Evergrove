import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { MongooseModule } from '@nestjs/mongoose';
import { resolve } from 'node:path';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { AutoFarmModule } from './modules/auto-farm/auto-farm.module';
import { FarmModule } from './modules/farm/farm.module';
import { ForestModule } from './modules/forest/forest.module';
import { GameDataModule } from './modules/game-data/game-data.module';
import { GameModule } from './modules/game/game.module';
import { HealthModule } from './modules/health/health.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { LivestockModule } from './modules/livestock/livestock.module';
import { MountainModule } from './modules/mountain/mountain.module';
import { OrderModule } from './modules/order/order.module';
import { RelationshipModule } from './modules/relationship/relationship.module';
import { RewardModule } from './modules/reward/reward.module';
import { ShopModule } from './modules/shop/shop.module';
import { StoryModule } from './modules/story/story.module';
import { WorldModule } from './modules/world/world.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [resolve(__dirname, '..', '.env'), '.env', '.env.local'],
    }),
    EventEmitterModule.forRoot(),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri:
          config.get<string>('MONGODB_URI') ??
          'mongodb://127.0.0.1:27017/happy_valley',
        lazyConnection: true,
        serverSelectionTimeoutMS: 8000,
      }),
    }),
    DatabaseModule,
    AuthModule,
    GameModule,
    InventoryModule,
    RewardModule,
    StoryModule,
    RelationshipModule,
    WorldModule,
    FarmModule,
    ForestModule,
    MountainModule,
    ShopModule,
    LivestockModule,
    OrderModule,
    AutoFarmModule,
    HealthModule,
    GameDataModule,
  ],
})
export class AppModule {}
