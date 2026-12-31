import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types, type HydratedDocument } from 'mongoose';

@Schema({ collection: 'idempotency_keys' })
export class IdempotencyKey {
  @Prop({ type: Types.ObjectId, ref: 'Player', required: true })
  playerId: Types.ObjectId;

  @Prop({ required: true })
  key: string;

  @Prop({ required: true })
  endpoint: string;

  @Prop({ required: true })
  statusCode: number;

  @Prop({ type: MongooseSchema.Types.Mixed })
  responseBody: unknown;

  @Prop({ type: Date, default: () => new Date(), expires: 86400 })
  createdAt: Date;
}

export type IdempotencyKeyDocument = HydratedDocument<IdempotencyKey>;
export const IdempotencyKeySchema = SchemaFactory.createForClass(IdempotencyKey);

IdempotencyKeySchema.index({ playerId: 1, key: 1 }, { unique: true });
