import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { STATUS_CODES } from 'http';

export interface ErrorResponse {
  statusCode: number;
  timestamp: string;
  path: string;
  method: string;
  message: string | string[];
  error?: string;
}

/**
 * Gives every error response the same shape (statusCode, timestamp, path,
 * method, message). Catches everything; register it before more specific
 * filters such as DatabaseExceptionFilter, since Nest checks the most
 * recently registered global filter first.
 *
 * - HttpException: its status and message.
 * - Client errors raised by Express middleware, e.g. the JSON body parser's
 *   413 for a body that is too large: their status and message, which those
 *   libraries mark as safe to show (`expose`).
 * - Anything else: 500 "Internal server error"; the details go only to the
 *   log, never to the client.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const { status, message, error } = describeException(exception);

    const errorResponse: ErrorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message,
    };
    if (process.env.NODE_ENV !== 'production') {
      errorResponse.error = error;
    }

    const logMessage = `${request.method} ${request.url} - ${status}: ${JSON.stringify(message)}`;
    if (status >= 500) {
      this.logger.error(
        logMessage,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(logMessage);
    }

    response.status(status).json(errorResponse);
  }
}

/** The response an error becomes; also used by the request log */
export function describeException(exception: unknown): {
  status: number;
  message: string | string[];
  error?: string;
} {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const body = exception.getResponse() as
      | string
      | { message?: string | string[]; error?: string };
    return {
      status,
      message:
        (typeof body === 'object' ? body?.message : body) ||
        exception.message ||
        STATUS_CODES[status] ||
        'Error',
      error: (typeof body === 'object' && body?.error) || STATUS_CODES[status],
    };
  }

  const err = exception as {
    status?: unknown;
    statusCode?: unknown;
    expose?: unknown;
    message?: unknown;
  } | null;
  const status = err?.status ?? err?.statusCode;
  if (
    typeof status === 'number' &&
    status >= 400 &&
    status < 500 &&
    err?.expose === true &&
    typeof err.message === 'string'
  ) {
    return { status, message: err.message, error: STATUS_CODES[status] };
  }

  return {
    status: 500,
    message: 'Internal server error',
    error: STATUS_CODES[500],
  };
}
