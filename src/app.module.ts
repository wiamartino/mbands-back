import { join } from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import * as Joi from 'joi';
import { TOKEN_LIFETIME } from './common/token-lifetime';
import { LoggerModule } from 'nestjs-pino';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthModule } from './health/health.module';
import { BandsModule } from './bands/bands.module';
import { MembersModule } from './members/members.module';
import { AlbumsModule } from './albums/albums.module';
import { SongsModule } from './songs/songs.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { EventsModule } from './events/events.module';
import { CountriesModule } from './countries/countries.module';
import { Band } from './bands/entities/band.entity';
import { Member } from './members/entities/member.entity';
import { Album } from './albums/entities/album.entity';
import { Song } from './songs/entities/song.entity';
import { User } from './users/entities/user.entity';
import { Role } from './users/entities/role.entity';
import { RefreshSession } from './users/entities/refresh-session.entity';
import { Event } from './events/entities/event.entity';
import { Country } from './countries/entities/country.entity';
import { envNumber } from './common/env';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'test', 'production')
          .default('development'),
        PORT: Joi.number().default(3000),
        FRONTEND_URL: Joi.string().uri().optional(),
        JWT_SECRET: Joi.string().min(16).required(),
        JWT_REFRESH_SECRET: Joi.string().min(16).optional(),
        JWT_ACCESS_EXPIRES_IN: TOKEN_LIFETIME.optional(),
        JWT_REFRESH_EXPIRES_IN: TOKEN_LIFETIME.optional(),
        DATABASE_URL: Joi.string().required(),
        LOG_LEVEL: Joi.string()
          .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent')
          .optional(),
        THROTTLE_TTL: Joi.number().integer().min(1).default(60000),
        THROTTLE_LIMIT: Joi.number().integer().min(1).default(100),
        TRUST_PROXY: Joi.string().allow('').optional(),
        BCRYPT_ROUNDS: Joi.number().integer().min(10).max(15).default(10),
      }),
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level:
          process.env.LOG_LEVEL ||
          (process.env.NODE_ENV === 'production'
            ? 'info'
            : process.env.NODE_ENV === 'test'
              ? 'silent'
              : 'debug'),
        // Requests are already logged (with sensitive fields redacted) by
        // LoggingInterceptor; don't log each one a second time
        autoLogging: false,
        redact: ['req.headers.authorization', 'req.headers.cookie'],
      },
    }),
    // Global default; auth routes tighten it with @Throttle()
    ThrottlerModule.forRoot([
      {
        ttl: envNumber('THROTTLE_TTL', 60000),
        limit: envNumber('THROTTLE_LIMIT', 100),
      },
    ]),
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        const isProduction = process.env.NODE_ENV === 'production';
        const isTest = process.env.NODE_ENV === 'test';

        return {
          type: 'postgres',
          url: process.env.DATABASE_URL,
          entities: [
            Band,
            Member,
            Album,
            Song,
            User,
            Role,
            RefreshSession,
            Event,
            Country,
          ],
          // Tests build their schema with the real migrations, so they run
          // against what production has (e.g. case-insensitive name indexes,
          // which synchronize can't create)
          synchronize: false,
          migrationsRun: isTest,
          migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
          logging: !isProduction && !isTest,
          // Log only errors in production
          logger: isProduction ? 'advanced-console' : 'advanced-console',
          // Connection pool configuration
          extra: {
            // Maximum number of clients in the pool
            // Production: 20-50 depending on load, Development: 10
            max: envNumber('DB_POOL_MAX', isProduction ? 30 : 10),

            // Minimum number of clients in the pool
            // Keep connections warm for faster queries
            min: envNumber('DB_POOL_MIN', isProduction ? 5 : 2),

            // Close idle clients after 30 seconds (production) or 10 seconds (dev)
            idleTimeoutMillis: envNumber(
              'DB_POOL_IDLE',
              isProduction ? 30000 : 10000,
            ),

            // Return an error after 10 seconds if connection cannot be established
            connectionTimeoutMillis: envNumber('DB_POOL_TIMEOUT', 10000),

            // Recycle a client after this many queries
            maxUses: envNumber('DB_POOL_MAX_USES', 7500),

            // Allow idle clients to be closed
            allowExitOnIdle: !isProduction,

            // Enable keep-alive to detect broken connections
            keepAlive: true,
            keepAliveInitialDelayMillis: 10000,

            // Query timeout (30 seconds)
            statement_timeout: envNumber('DB_STATEMENT_TIMEOUT', 30000),

            // Application name for easier monitoring in pg_stat_activity
            application_name: process.env.DB_APP_NAME || 'mbands-api',

            // SSL configuration for production
            ...(isProduction && process.env.DB_SSL === 'true'
              ? {
                  ssl: {
                    rejectUnauthorized:
                      process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
                    ca: process.env.DB_SSL_CA,
                    key: process.env.DB_SSL_KEY,
                    cert: process.env.DB_SSL_CERT,
                  },
                }
              : {}),
          },
          // Retry connection attempts
          retryAttempts: envNumber('DB_RETRY_ATTEMPTS', 10),
          retryDelay: envNumber('DB_RETRY_DELAY', 3000),
          // Auto-load entities
          autoLoadEntities: true,
          // Connection pool eviction
          maxQueryExecutionTime: isProduction
            ? envNumber('DB_MAX_QUERY_TIME', 5000)
            : 10000,
        };
      },
    }),
    HealthModule,
    BandsModule,
    MembersModule,
    AlbumsModule,
    SongsModule,
    AuthModule,
    UsersModule,
    EventsModule,
    CountriesModule,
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
