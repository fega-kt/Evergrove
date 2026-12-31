import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';
import { QuestStatus } from '@happy-valley/shared';

@Schema({ collection: 'player_quests', timestamps: true })
export class PlayerQuest {
  @Prop({ type: Types.ObjectId, ref: 'Player', required: true, index: true })
  playerId: Types.ObjectId;

  @Prop({ required: true })
  questId: string;

  @Prop({ required: true })
  chapterId: string;

  @Prop({
    type: String,
    enum: Object.values(QuestStatus),
    default: QuestStatus.ACTIVE,
  })
  status: QuestStatus;

  @Prop({ type: Map, of: Number, default: {} })
  progress: Map<string, number>;

  @Prop({ type: Date, default: null })
  completedAt: Date | null;

  @Prop({ type: Date, default: null })
  claimedAt: Date | null;
}

export type PlayerQuestDocument = HydratedDocument<PlayerQuest>;
export const PlayerQuestSchema = SchemaFactory.createForClass(PlayerQuest);

PlayerQuestSchema.index({ playerId: 1, questId: 1 }, { unique: true });
