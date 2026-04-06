import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class UserMongo extends Document {
  @Prop({ required: true })
  nombre: string;

  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ required: true })
  telefono: string;

  @Prop({ required: true })
  edad: number;

  @Prop({ default: null })
  deletedAt: Date;
}

export const UserMongoSchema = SchemaFactory.createForClass(UserMongo);
