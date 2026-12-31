import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ErrorResponseDto } from './dto/error-response.dto';

const DESCRIPTIONS = {
  400: 'Invalid input; the message names the field',
  401: 'Not logged in, or the session has ended',
  403: 'Your role does not allow this',
  404: 'The record, or one it refers to, does not exist',
  409: 'Conflicts with existing data or a change made at the same time',
  429: 'Too many requests',
} as const;

/** Lists the error responses of a route, or of every route of a controller, in the API docs. */
export const ApiErrors = (...statuses: (keyof typeof DESCRIPTIONS)[]) =>
  applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: DESCRIPTIONS[status],
        type: ErrorResponseDto,
      }),
    ),
  );
