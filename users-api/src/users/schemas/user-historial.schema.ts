import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema()
export class UserHistorialMongo extends Document {
  @Prop({ type: Types.ObjectId, required: true })
  userId: Types.ObjectId;

  @Prop({ required: true })
  accion: string;

  @Prop({ type: Object, default: null })
  valoresAnteriores: Record<string, any>;

  @Prop({ type: Object, default: null })
  valoresNuevos: Record<string, any>;

  @Prop({ type: [String], default: [] })
  camposModificados: string[];

  @Prop({ default: () => new Date() })
  timestamp: Date;
}

export const UserHistorialMongoSchema =
  SchemaFactory.createForClass(UserHistorialMongo);
