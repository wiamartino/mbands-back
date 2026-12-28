import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { ErrorResponse } from './http-exception.filter';

/** PostgreSQL error codes this filter turns into client errors. */
const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';
const PG_NUMERIC_OUT_OF_RANGE = '22003';
const PG_STRING_TOO_LONG = '22001';
const PG_INVALID_CHARACTER = '22021';
const PG_DEADLOCK = '40P01';

/**
 * The response a database error becomes. Exported so the request log can
 * record the status the client gets, before this filter sends it.
 */
export function mapDatabaseError(error: unknown): {
  status: number;
  message: string;
  error: string;
} {
  const code =
    error instanceof QueryFailedError
      ? (error as QueryFailedError & { code?: string }).code
      : undefined;
  switch (code) {
    case PG_UNIQUE_VIOLATION:
      return {
        status: HttpStatus.CONFLICT,
        message: 'A record with these values already exists',
        error: 'Conflict',
      };
    case PG_FOREIGN_KEY_VIOLATION:
      return {
        status: HttpStatus.CONFLICT,
        message: 'The record is referenced by, or references, another record',
        error: 'Conflict',
      };
    case PG_NUMERIC_OUT_OF_RANGE:
    case PG_STRING_TOO_LONG:
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'A value is out of range for its field',
        error: 'Bad Request',
      };
    case PG_INVALID_CHARACTER:
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Text contains a character that cannot be stored',
        error: 'Bad Request',
      };
    case PG_DEADLOCK:
      return {
        status: HttpStatus.CONFLICT,
        message: 'The request clashed with another one. Please try again.',
        error: 'Conflict',
      };
    default:
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
        error: 'Internal Server Error',
      };
  }
}

/**
 * Database errors that a client can cause (a duplicate name, a value too
 * large for its column) become 4xx responses instead of a bare 500.
 * Anything else stays a 500, without leaking the SQL or driver message.
 */
@Catch(QueryFailedError)
export class DatabaseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('DatabaseExceptionFilter');

  catch(exception: QueryFailedError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const code = (exception as QueryFailedError & { code?: string }).code;

    const { status, message, error } = mapDatabaseError(exception);

    const body: ErrorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message,
    };
    if (process.env.NODE_ENV !== 'production') {
      body.error = error;
    }

    const logMessage = `${request.method} ${request.url} - ${status}: database error ${code ?? 'unknown'}`;
    if (status >= 500) {
      this.logger.error(logMessage, exception.stack);
    } else {
      this.logger.warn(logMessage);
    }

    response.status(status).json(body);
  }
}
