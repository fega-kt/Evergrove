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

  @Prop({ default: false })
  forestUnlocked: boolean;

  @Prop({ default: false })
  bridgeRepaired: boolean;

  @Prop({ default: false })
  mountainUnlocked: boolean;

  @Prop({ default: false })
  forgeRestored: boolean;

  @Prop({ default: false })
  festivalHeld: boolean;

  @Prop({ type: [String], default: ['farm'] })
  unlockedZones: string[];

  @Prop({ type: Map, of: Boolean, default: {} })
  flags: Map<string, boolean>;
}

export const WorldStateSchema = SchemaFactory.createForClass(WorldState);

@Schema({ _id: false })
export class PlayerStats {
  @Prop({ default: 0, min: 0 })
  totalHarvests: number;

  @Prop({ default: 0, min: 0 })
  totalForages: number;

  @Prop({ default: 0, min: 0 })
  totalFishCaught: number;

  @Prop({ default: 0, min: 0 })
  totalMines: number;

  @Prop({ default: 0, min: 0 })
  totalCrafts: number;

  @Prop({ default: 0, min: 0 })
  totalOrdersDelivered: number;

  @Prop({ default: 0, min: 0 })
  totalGiftsGiven: number;
}

export const PlayerStatsSchema = SchemaFactory.createForClass(PlayerStats);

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

  @Prop({ default: 1, min: 1, max: 3 })
  toolTier: number;

  @Prop({
    type: WorldStateSchema,
    default: () => ({
      houseRepaired: false,
      barnBuilt: false,
      villageUnlocked: false,
      marketRestored: false,
      jackReturned: false,
      forestUnlocked: false,
      bridgeRepaired: false,
      mountainUnlocked: false,
      forgeRestored: false,
      festivalHeld: false,
      unlockedZones: ['farm'],
      flags: {},
    }),
  })
  worldState: WorldState;

  @Prop({ type: [String], default: [] })
  discoveredItems: string[];

  @Prop({ type: [String], default: [] })
  placedDecorations: string[];

  @Prop({ type: [String], default: [] })
  claimedAchievements: string[];

  @Prop({
    type: PlayerStatsSchema,
    default: () => ({
      totalHarvests: 0,
      totalForages: 0,
      totalFishCaught: 0,
      totalMines: 0,
      totalCrafts: 0,
      totalOrdersDelivered: 0,
      totalGiftsGiven: 0,
    }),
  })
  stats: PlayerStats;

  @Prop({ type: Map, of: Date, default: {} })
  forestSpotReadyAt: Map<string, Date>;

  @Prop({ type: Date, default: null })
  fishingReadyAt: Date | null;

  @Prop({ type: Map, of: Date, default: {} })
  mineNodeReadyAt: Map<string, Date>;

  @Prop({ type: String, default: null })
  dailyDateKey: string | null;

  @Prop({ type: Map, of: Number, default: {} })
  dailyProgress: Map<string, number>;

  @Prop({ type: [String], default: [] })
  dailyClaimedIds: string[];
}

export type PlayerDocument = HydratedDocument<Player>;
export const PlayerSchema = SchemaFactory.createForClass(Player);
