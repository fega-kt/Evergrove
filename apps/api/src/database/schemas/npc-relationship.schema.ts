import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

@Schema({ collection: 'npc_relationships', timestamps: true })
export class NpcRelationship {
  @Prop({ type: Types.ObjectId, ref: 'Player', required: true, index: true })
  playerId: Types.ObjectId;

  @Prop({ required: true })
  npcId: string;

  @Prop({ required: true, default: 0, min: 0 })
  points: number;
}

export type NpcRelationshipDocument = HydratedDocument<NpcRelationship>;
export const NpcRelationshipSchema = SchemaFactory.createForClass(NpcRelationship);

NpcRelationshipSchema.index({ playerId: 1, npcId: 1 }, { unique: true });
