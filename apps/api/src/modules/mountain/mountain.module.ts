import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { MountainController } from './mountain.controller';
import { MountainService } from './mountain.service';

@Module({
  imports: [InventoryModule],
  controllers: [MountainController],
  providers: [MountainService],
  exports: [MountainService],
})
export class MountainModule {}
