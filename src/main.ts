import { NestFactory, Reflector } from '@nestjs/core';
import {
  ClassSerializerInterceptor,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import helmet from 'helmet';
import * as compression from 'compression';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { DatabaseExceptionFilter } from './common/filters/database-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { Logger as PinoLogger } from 'nestjs-pino';
import * as fs from 'fs';
import { NextFunction, Request, Response } from 'express';
import { parseTrustProxy } from './common/trust-proxy';

async function bootstrap() {
  let app;

  // Setup HTTPS if enabled
  const httpsEnabled = process.env.HTTPS_ENABLED === 'true';
  const isProduction = process.env.NODE_ENV === 'production';
  const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
  // In production, HTTPS is either served here or ended at a trusted proxy
  const httpsAtProxy = isProduction && !httpsEnabled;

  if (httpsEnabled) {
    const certPath = process.env.SSL_CERT_PATH || './certs/certificate.pem';
    const keyPath = process.env.SSL_KEY_PATH || './certs/private-key.pem';

    if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
      const httpsOptions = {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
      };
      app = await NestFactory.create(AppModule, {
        httpsOptions,
        bufferLogs: true,
      });
    } else {
      const errorMsg = `SSL certificates not found at ${certPath} and ${keyPath}`;
      if (isProduction) {
        throw new Error(`HTTPS enforced in production: ${errorMsg}`);
      }
      Logger.warn(`${errorMsg}. Running in HTTP mode.`, 'Bootstrap');
      app = await NestFactory.create(AppModule, { bufferLogs: true });
    }
  } else {
    if (isProduction && trustProxy === undefined) {
      throw new Error(
        'In production, set HTTPS_ENABLED=true, or run behind a reverse proxy that serves HTTPS and set TRUST_PROXY',
      );
    }
    app = await NestFactory.create(AppModule, { bufferLogs: true });
  }

  if (trustProxy !== undefined) {
    // Client address (rate limiting, logs) and protocol come from the
    // proxy's X-Forwarded-* headers instead of the connection
    app.set('trust proxy', trustProxy);
  }
  if (httpsAtProxy) {
    // The proxy must have received the request over HTTPS. The health
    // check is exempt: Docker's HEALTHCHECK calls the app directly
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.secure || req.path === '/v1/health') {
        return next();
      }
      res.status(403).json({
        statusCode: 403,
        message: 'HTTPS required',
      });
    });
  }
  // Structured JSON logs (nestjs-pino); buffered startup logs are flushed here
  app.useLogger(app.get(PinoLogger));

  // Global prefix for APIs
  app.setGlobalPrefix('v1');

  // Enable graceful shutdown hooks
  app.enableShutdownHooks();

  // Global logging interceptor
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    // Applies @Exclude() so password/refresh-token hashes never leave the API
    new ClassSerializerInterceptor(app.get(Reflector)),
  );

  // Global exception filter
  // Database errors (e.g. duplicate names) map to 4xx instead of a bare 500
  app.useGlobalFilters(
    // Order matters: Nest checks the last one first, so database errors
    // reach DatabaseExceptionFilter before the catch-all
    new HttpExceptionFilter(),
    new DatabaseExceptionFilter(),
  );

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Strip properties that do not have decorators
      forbidNonWhitelisted: true, // Throw an error if non-whitelisted properties are found
      transform: true, // Automatically transform payloads to be objects typed according to their DTO classes
      // Validation messages stay on in production: they name the field and
      // the rule (as the API docs do), which clients need to show the user
    }),
  );

  // Enable CORS
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:4200',
    credentials: true,
  });

  // Security headers
  app.use(helmet());

  // Response compression
  app.use(compression());

  // Swagger configuration
  const config = new DocumentBuilder()
    .setTitle('Music Bands API')
    .setDescription('API for managing music bands, albums, songs, and members')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      'access-token',
    )
    .addTag('Authentication', 'User authentication and registration')
    .addTag('Bands', 'Band management operations')
    .addTag('Albums', 'Album management operations')
    .addTag('Songs', 'Song management operations')
    .addTag('Members', 'Member management operations')
    .build();
  if (process.env.NODE_ENV !== 'production') {
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api', app, document, {
      jsonDocumentUrl: 'api/json',
    });
  }

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port);
  const protocol = httpsEnabled ? 'https' : 'http';
  if (httpsAtProxy) {
    Logger.log(
      `HTTPS is served by the proxy (TRUST_PROXY=${String(trustProxy)}); plain HTTP requests are refused`,
      'Bootstrap',
    );
  }
  Logger.log(`Listening on ${protocol}://localhost:${port}/v1`, 'Bootstrap');
  if (process.env.NODE_ENV !== 'production') {
    Logger.log(`Swagger: ${protocol}://localhost:${port}/api`, 'Bootstrap');
  }
}
bootstrap();
