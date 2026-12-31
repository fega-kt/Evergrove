import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { ForestController } from './forest.controller';
import { ForestService } from './forest.service';

@Module({
  imports: [InventoryModule],
  controllers: [ForestController],
  providers: [ForestService],
  exports: [ForestService],
})
export class ForestModule {}
