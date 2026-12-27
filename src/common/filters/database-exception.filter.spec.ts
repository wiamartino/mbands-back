import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { DatabaseExceptionFilter } from './database-exception.filter';

describe('DatabaseExceptionFilter', () => {
  let filter: DatabaseExceptionFilter;
  let json: jest.Mock;
  let status: jest.Mock;
  let host: ArgumentsHost;

  const dbError = (code?: string) => {
    const driverError = Object.assign(new Error('driver detail'), { code });
    return new QueryFailedError('INSERT ...', [], driverError);
  };

  beforeEach(() => {
    filter = new DatabaseExceptionFilter();
    json = jest.fn();
    status = jest.fn().mockReturnValue({ json });
    host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({ url: '/v1/bands', method: 'POST' }),
      }),
    } as unknown as ArgumentsHost;
    jest.spyOn((filter as any).logger, 'warn').mockImplementation();
    jest.spyOn((filter as any).logger, 'error').mockImplementation();
  });

  it.each([
    ['23505', HttpStatus.CONFLICT],
    ['23503', HttpStatus.CONFLICT],
    ['22003', HttpStatus.BAD_REQUEST],
    ['22001', HttpStatus.BAD_REQUEST],
    ['22021', HttpStatus.BAD_REQUEST],
    ['40P01', HttpStatus.CONFLICT],
    ['53300', HttpStatus.INTERNAL_SERVER_ERROR],
    [undefined, HttpStatus.INTERNAL_SERVER_ERROR],
  ])('maps code %p to %p', (code, expected) => {
    filter.catch(dbError(code), host);

    expect(status).toHaveBeenCalledWith(expected);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: expected,
        path: '/v1/bands',
        method: 'POST',
      }),
    );
  });

  it('does not leak the driver message or SQL', () => {
    filter.catch(dbError('23505'), host);
    const body = JSON.stringify(json.mock.calls[0][0]);
    expect(body).not.toContain('driver detail');
    expect(body).not.toContain('INSERT');
  });
});
