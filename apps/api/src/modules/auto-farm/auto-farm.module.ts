import { Module } from '@nestjs/common';
import { FarmModule } from '../farm/farm.module';
import { ForestModule } from '../forest/forest.module';
import { LivestockModule } from '../livestock/livestock.module';
import { MountainModule } from '../mountain/mountain.module';
import { OrderModule } from '../order/order.module';
import { ShopModule } from '../shop/shop.module';
import { WorldModule } from '../world/world.module';
import { AutoFarmController } from './auto-farm.controller';
import { AutoFarmService } from './auto-farm.service';

@Module({
  imports: [
    FarmModule,
    ShopModule,
    LivestockModule,
    OrderModule,
    ForestModule,
    MountainModule,
    WorldModule,
  ],
  controllers: [AutoFarmController],
  providers: [AutoFarmService],
})
export class AutoFarmModule {}
