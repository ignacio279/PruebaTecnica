import { Module, DynamicModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from './users/users.module';
import { NotificationsModule } from './notifications/notifications.module';

const dbEngine = (process.env.DB_ENGINE || 'postgres').toLowerCase();

const dbModule: DynamicModule =
  dbEngine === 'mongo'
    ? MongooseModule.forRootAsync({
        inject: [ConfigService],
        useFactory: (config: ConfigService) => {
          const user = config.get('MONGO_USER');
          const pass = config.get('MONGO_PASSWORD');
          const host = config.get('MONGO_HOST');
          const port = config.get('MONGO_PORT');
          return {
            uri: `mongodb://${user}:${pass}@${host}:${port}/?authSource=admin`,
          };
        },
      })
    : TypeOrmModule.forRootAsync({
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          type: 'postgres',
          host: config.get('POSTGRES_HOST'),
          port: config.get<number>('POSTGRES_PORT'),
          username: config.get('POSTGRES_USER'),
          password: config.get('POSTGRES_PASSWORD'),
          database: config.get('POSTGRES_DB'),
          autoLoadEntities: true,
          synchronize: true,
        }),
      });

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    dbModule,
    UsersModule,
    NotificationsModule,
  ],
})
export class AppModule {}
