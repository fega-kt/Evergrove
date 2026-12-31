import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { RewardService } from './reward.service';

@Module({
  imports: [InventoryModule],
  providers: [RewardService],
  exports: [RewardService],
})
export class RewardModule {}
