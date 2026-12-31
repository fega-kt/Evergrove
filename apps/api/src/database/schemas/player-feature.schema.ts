import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

@Schema({ collection: 'player_features', timestamps: true })
export class PlayerFeature {
  @Prop({ type: Types.ObjectId, ref: 'Player', required: true, index: true })
  playerId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true, uppercase: true })
  featureKey: string;

  @Prop({ default: true })
  enabled: boolean;

  @Prop({ type: String, default: null })
  note?: string | null;

  @Prop({ type: Date, default: null })
  expiresAt?: Date | null;

  @Prop({ type: Object, default: null })
  config?: Record<string, unknown> | null;
}

export type PlayerFeatureDocument = HydratedDocument<PlayerFeature>;
export const PlayerFeatureSchema = SchemaFactory.createForClass(PlayerFeature);

PlayerFeatureSchema.index({ playerId: 1, featureKey: 1 }, { unique: true });
