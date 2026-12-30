import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Body of every error response, for the API docs (see HttpExceptionFilter) */
export class ErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: '2027-01-01T12:00:00.000Z' })
  timestamp: string;

  @ApiProperty({ example: '/v1/bands' })
  path: string;

  @ApiProperty({ example: 'POST' })
  method: string;

  @ApiProperty({
    description: 'What went wrong; a list for validation errors',
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: ['name should not be empty'],
  })
  message: string | string[];

  @ApiPropertyOptional({
    description: 'Name of the status; left out in production',
    example: 'Bad Request',
  })
  error?: string;
}
