import { Global, Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { RewardModule } from '../reward/reward.module';
import { DialogueService } from './dialogue.service';
import { QuestEngineService } from './quest-engine.service';
import { StoryController } from './story.controller';

@Global()
@Module({
  imports: [InventoryModule, RewardModule],
  controllers: [StoryController],
  providers: [QuestEngineService, DialogueService],
  exports: [QuestEngineService, DialogueService],
})
export class StoryModule {}
