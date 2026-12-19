import { QueryFailedError } from 'typeorm';
import { mapDatabaseError } from '../filters/database-exception.filter';
import { describeException } from '../filters/http-exception.filter';
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Request, Response } from 'express';

export interface RequestLog {
  timestamp: string;
  method: string;
  url: string;
  query?: Record<string, any>;
  body?: Record<string, any>;
  ip?: string;
  userAgent?: string;
}

export interface ResponseLog {
  ip?: string;
  statusCode: number;
  duration: number;
  message?: string;
  error?: string;
}

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    const startTime = Date.now();
    const requestLog: RequestLog = {
      timestamp: new Date().toISOString(),
      method: request.method,
      url: request.originalUrl || request.url,
      ip: this.getClientIp(request),
      userAgent: request.get('user-agent'),
    };

    // Log query parameters if present
    if (Object.keys(request.query).length > 0) {
      requestLog.query = request.query;
    }

    // Log request body for POST/PUT/PATCH, excluding sensitive fields
    if (this.shouldLogBody(request.method) && request.body) {
      requestLog.body = this.sanitizeBody(request.body);
    }

    // Details go in the log object: a second string argument would be
    // taken as the context (or dropped) by the pino logger
    this.logger.debug({
      msg: `→ ${requestLog.method} ${requestLog.url}`,
      ...requestLog,
    });

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startTime;
        const statusCode = response.statusCode;

        const responseLog: ResponseLog = {
          statusCode,
          duration,
          ip: requestLog.ip,
        };

        const logMessage = `← ${requestLog.method} ${requestLog.url} ${statusCode} (+${duration}ms)`;

        switch (true) {
          case statusCode >= 500:
            this.logger.error({ msg: logMessage, ...responseLog });
            break;
          case statusCode >= 400:
            this.logger.warn({ msg: logMessage, ...responseLog });
            break;
          case statusCode >= 300:
            this.logger.log(logMessage);
            break;
          default:
            this.logger.log(logMessage);
        }
      }),
      catchError((error) => {
        const duration = Date.now() - startTime;
        // HTTP exceptions know their status. A database error gets its
        // status from DatabaseExceptionFilter later, so work out the same
        // one here; anything else becomes a 500
        const statusCode: number =
          typeof error?.getStatus === 'function'
            ? error.getStatus()
            : error instanceof QueryFailedError
              ? mapDatabaseError(error).status
              : describeException(error).status;

        const errorLog = {
          statusCode,
          duration,
          ip: requestLog.ip,
          error: error?.message,
          message: error?.response?.message || error?.message,
        };

        const logMessage = `← ${requestLog.method} ${requestLog.url} ${statusCode} (+${duration}ms)`;
        if (statusCode < 500) {
          // Client errors (validation, auth, conflicts) are not server faults
          this.logger.warn({ msg: logMessage, ...errorLog });
        } else {
          this.logger.error({
            msg: `${logMessage} [ERROR]`,
            ...errorLog,
            stack: error?.stack,
          });
        }

        throw error;
      }),
    );
  }

  /**
   * Client IP as Express resolved it
   * (honours TRUST_PROXY)
   */
  private getClientIp(request: Request): string {
    // Express sets request.ip from X-Forwarded-For only when TRUST_PROXY
    // trusts the proxy; reading the header directly would let any client
    // put any address in the logs
    return request.ip || request.socket?.remoteAddress || 'unknown';
  }

  /**
   * Determine if request body should be logged
   */
  private shouldLogBody(method: string): boolean {
    return ['POST', 'PUT', 'PATCH'].includes(method);
  }

  /**
   * Remove sensitive fields from request body. A key is sensitive when its
   * lower-cased name contains any marker, so currentPassword, newPassword,
   * refresh_token and the like are all caught, at any depth.
   */
  private sanitizeBody(body: any): Record<string, any> {
    return LoggingInterceptor.redact(body) as Record<string, any>;
  }

  private static readonly SENSITIVE_KEY_MARKERS = [
    'password',
    'token',
    'secret',
    'apikey',
    'api_key',
    'authorization',
    'creditcard',
    'ssn',
  ];

  private static isSensitiveKey(key: string): boolean {
    const lower = key.toLowerCase();
    return LoggingInterceptor.SENSITIVE_KEY_MARKERS.some((marker) =>
      lower.includes(marker),
    );
  }

  private static redact(value: unknown, depth = 0): unknown {
    // Bodies are small; the depth cap only guards against pathological input
    if (depth > 10 || value === null || typeof value !== 'object') {
      return value;
    }
    if (Array.isArray(value)) {
      return value.map((item) => LoggingInterceptor.redact(item, depth + 1));
    }
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = LoggingInterceptor.isSensitiveKey(key)
        ? '***REDACTED***'
        : LoggingInterceptor.redact(item, depth + 1);
    }
    return result;
  }
}
