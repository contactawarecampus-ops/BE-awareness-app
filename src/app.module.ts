import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { CollegeModule } from './college/college.module';
import { isLocalDbHost } from './database/db-host.util';
import { SeedModule } from './seed/seed.module';
import { StudentModule } from './student/student.module';
import { PublicModule } from './public/public.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const host = config.get<string>('DB_HOST', 'localhost');
        const isLocal = isLocalDbHost(host);
        let synchronize = config.get<string>('DB_SYNC', 'false') === 'true';

        // TypeORM synchronize issues CREATE EXTENSION "uuid-ossp" on every boot.
        // Never allow that against Supabase / remote hosts — use migrations.
        if (synchronize && !isLocal) {
          console.warn(
            `[TypeORM] DB_SYNC=true ignored for non-local DB_HOST (${host}). Using synchronize=false.`,
          );
          synchronize = false;
        }
        if (process.env.NODE_ENV === 'production' && synchronize) {
          throw new Error(
            'DB_SYNC must be false in production — use migrations',
          );
        }

        return {
          type: 'postgres' as const,
          host,
          port: Number(config.get('DB_PORT', 5432)),
          username: config.get<string>('DB_USER', 'postgres'),
          password: config.get<string>('DB_PASSWORD', 'postgres'),
          database: config.get<string>('DB_NAME', 'awarecampus'),
          autoLoadEntities: true,
          synchronize,
          // Supabase and most cloud Postgres require SSL.
          ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
        };
      },
    }),
    AuthModule,
    CollegeModule,
    StudentModule,
    PublicModule,
    SeedModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
