import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';
import { PlotState } from '@happy-valley/shared';

@Schema({ collection: 'farm_plots', timestamps: true })
export class FarmPlot {
  @Prop({ type: Types.ObjectId, ref: 'Player', required: true, index: true })
  playerId: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  plotIndex: number;

  @Prop({ required: true })
  x: number;

  @Prop({ required: true })
  y: number;

  @Prop({
    type: String,
    enum: Object.values(PlotState),
    default: PlotState.WEEDS,
  })
  state: PlotState;

  @Prop({ type: String, default: null })
  cropId: string | null;

  @Prop({ type: Date, default: null })
  plantedAt: Date | null;

  @Prop({ type: Date, default: null })
  harvestableAt: Date | null;
}

export type FarmPlotDocument = HydratedDocument<FarmPlot>;
export const FarmPlotSchema = SchemaFactory.createForClass(FarmPlot);

FarmPlotSchema.index({ playerId: 1, plotIndex: 1 }, { unique: true });
