import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';
import { AnimalState } from '@happy-valley/shared';

@Schema({ collection: 'player_animals', timestamps: true })
export class PlayerAnimal {
  @Prop({ type: Types.ObjectId, ref: 'Player', required: true, index: true })
  playerId: Types.ObjectId;

  @Prop({ required: true, min: 0, max: 3 })
  slotIndex: number;

  @Prop({ required: true })
  animalType: string;

  @Prop({
    type: String,
    enum: Object.values(AnimalState),
    default: AnimalState.HUNGRY,
  })
  state: AnimalState;

  @Prop({ type: Date, default: null })
  fedAt: Date | null;

  @Prop({ type: Date, default: null })
  readyAt: Date | null;
}

export type PlayerAnimalDocument = HydratedDocument<PlayerAnimal>;
export const PlayerAnimalSchema = SchemaFactory.createForClass(PlayerAnimal);

PlayerAnimalSchema.index({ playerId: 1, slotIndex: 1 }, { unique: true });
