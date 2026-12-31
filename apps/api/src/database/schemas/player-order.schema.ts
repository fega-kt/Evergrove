import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

@Schema({ _id: false })
export class OrderRequirement {
  @Prop({ required: true })
  itemId: string;

  @Prop({ required: true, min: 1 })
  quantity: number;
}

export const OrderRequirementSchema = SchemaFactory.createForClass(OrderRequirement);

@Schema({ collection: 'player_orders', timestamps: true })
export class PlayerOrder {
  @Prop({ type: Types.ObjectId, ref: 'Player', required: true, index: true })
  playerId: Types.ObjectId;

  @Prop({ required: true, min: 0, max: 2 })
  slotIndex: number;

  @Prop({ required: true })
  customerNpcId: string;

  @Prop({ required: true })
  title: string;

  @Prop({ type: [OrderRequirementSchema], required: true })
  items: OrderRequirement[];

  @Prop({ required: true, min: 1 })
  rewardGold: number;

  @Prop({ required: true, min: 1 })
  rewardXp: number;

  @Prop({ required: true, min: 1, default: 15 })
  rewardFriendship: number;
}

export type PlayerOrderDocument = HydratedDocument<PlayerOrder>;
export const PlayerOrderSchema = SchemaFactory.createForClass(PlayerOrder);

PlayerOrderSchema.index({ playerId: 1, slotIndex: 1 }, { unique: true });
