import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { UserHistorial } from './entities/user-historial.entity';
import { UserMongo, UserMongoSchema } from './schemas/user.schema';
import {
  UserHistorialMongo,
  UserHistorialMongoSchema,
} from './schemas/user-historial.schema';
import { UsersRepository } from './repositories/users.repository';
import { PostgresUsersRepository } from './repositories/postgres-users.repository';
import { MongoUsersRepository } from './repositories/mongo-users.repository';

const dbEngine = (process.env.DB_ENGINE || 'postgres').toLowerCase();
const isMongo = dbEngine === 'mongo';

const dbImports = isMongo
  ? [
      MongooseModule.forFeature([
        { name: UserMongo.name, schema: UserMongoSchema },
        { name: UserHistorialMongo.name, schema: UserHistorialMongoSchema },
      ]),
    ]
  : [TypeOrmModule.forFeature([User, UserHistorial])];

@Module({
  imports: [NotificationsModule, ...dbImports],
  controllers: [UsersController],
  providers: [
    UsersService,
    {
      provide: UsersRepository,
      useClass: isMongo ? MongoUsersRepository : PostgresUsersRepository,
    },
  ],
})
export class UsersModule {}
