import { Global, Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { RelationshipController } from './relationship.controller';
import { RelationshipService } from './relationship.service';

@Global()
@Module({
  imports: [InventoryModule],
  controllers: [RelationshipController],
  providers: [RelationshipService],
  exports: [RelationshipService],
})
export class RelationshipModule {}
