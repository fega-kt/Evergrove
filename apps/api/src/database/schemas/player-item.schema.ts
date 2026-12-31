import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

@Schema({ collection: 'player_items', timestamps: true })
export class PlayerItem {
  @Prop({ type: Types.ObjectId, ref: 'Player', required: true, index: true })
  playerId: Types.ObjectId;

  @Prop({ required: true })
  itemId: string;

  @Prop({ required: true, min: 0, default: 0 })
  quantity: number;
}

export type PlayerItemDocument = HydratedDocument<PlayerItem>;
export const PlayerItemSchema = SchemaFactory.createForClass(PlayerItem);

PlayerItemSchema.index({ playerId: 1, itemId: 1 }, { unique: true });
