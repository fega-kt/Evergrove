import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { FarmController } from './farm.controller';
import { FarmService } from './farm.service';

@Module({
  imports: [InventoryModule],
  controllers: [FarmController],
  providers: [FarmService],
})
export class FarmModule {}
