import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ _id: false })
export class WorldState {
  @Prop({ default: false })
  houseRepaired: boolean;

  @Prop({ default: false })
  barnBuilt: boolean;

  @Prop({ default: false })
  villageUnlocked: boolean;

  @Prop({ default: false })
  marketRestored: boolean;

  @Prop({ default: false })
  jackReturned: boolean;

  @Prop({ type: [String], default: ['farm'] })
  unlockedZones: string[];

  @Prop({ type: Map, of: Boolean, default: {} })
  flags: Map<string, boolean>;
}

export const WorldStateSchema = SchemaFactory.createForClass(WorldState);

@Schema({ collection: 'players', timestamps: true })
export class Player {
  @Prop({ required: true, unique: true, trim: true })
  username: string;

  @Prop({ type: String, unique: true, sparse: true, lowercase: true, trim: true })
  email?: string;

  @Prop({ type: String, select: false })
  passwordHash?: string;

  @Prop({ default: true })
  isGuest: boolean;

  @Prop({ default: 50, min: 0 })
  gold: number;

  @Prop({ default: 0, min: 0 })
  xp: number;

  @Prop({ default: 1, min: 1 })
  level: number;

  @Prop({
    type: WorldStateSchema,
    default: () => ({
      houseRepaired: false,
      barnBuilt: false,
      villageUnlocked: false,
      marketRestored: false,
      jackReturned: false,
      unlockedZones: ['farm'],
      flags: {},
    }),
  })
  worldState: WorldState;
}

export type PlayerDocument = HydratedDocument<Player>;
export const PlayerSchema = SchemaFactory.createForClass(Player);
