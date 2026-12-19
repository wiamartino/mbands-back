import { ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { LoggingInterceptor } from './logging.interceptor';
import { of, throwError } from 'rxjs';
import { QueryFailedError } from 'typeorm';
import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';

describe('LoggingInterceptor', () => {
  let interceptor: LoggingInterceptor;

  beforeEach(() => {
    interceptor = new LoggingInterceptor();
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'debug').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  describe('intercept', () => {
    let mockContext: ExecutionContext;
    let mockRequest: any;
    let mockResponse: any;
    let mockCallHandler: CallHandler;

    beforeEach(() => {
      mockRequest = {
        method: 'GET',
        url: '/test',
        originalUrl: '/test',
        query: {},
        body: {},
        headers: {
          'user-agent': 'Jest/Test',
        },
        get: jest.fn((header: string) => {
          if (header === 'user-agent') return 'Jest/Test';
          return undefined;
        }),
        socket: {
          remoteAddress: '127.0.0.1',
        },
        connection: {
          remoteAddress: '127.0.0.1',
        },
      };

      mockResponse = {
        statusCode: 200,
      };

      const mockHttpContext = {
        getRequest: jest.fn().mockReturnValue(mockRequest),
        getResponse: jest.fn().mockReturnValue(mockResponse),
      };

      mockContext = {
        switchToHttp: jest.fn().mockReturnValue(mockHttpContext),
      } as any;

      mockCallHandler = {
        handle: jest.fn().mockReturnValue(of(null)),
      };
    });

    it('should log successful GET request', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      const logSpy = jest.spyOn(Logger.prototype, 'log');

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        expect(debugSpy).toHaveBeenCalled();
        expect(logSpy).toHaveBeenCalled();
        done();
      });
    });

    it('should include request method and URL in log', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.method = 'POST';
      mockRequest.url = '/api/users';
      mockRequest.originalUrl = '/api/users';

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = debugSpy.mock.calls[0];
        expect(call[0].msg).toContain('POST');
        expect(call[0].msg).toContain('/api/users');
        done();
      });
    });

    it('should measure response duration', (done) => {
      const logSpy = jest.spyOn(Logger.prototype, 'log');

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = logSpy.mock.calls[0];
        expect(call[0]).toMatch(/\+\d+ms/);
        done();
      });
    });

    it('should log response status code', (done) => {
      const logSpy = jest.spyOn(Logger.prototype, 'log');
      mockResponse.statusCode = 201;

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = logSpy.mock.calls[0];
        expect(call[0]).toContain('201');
        done();
      });
    });

    it('should log 4xx responses as warnings', (done) => {
      const warnSpy = jest.spyOn(Logger.prototype, 'warn');
      mockResponse.statusCode = 404;

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        expect(warnSpy).toHaveBeenCalled();
        done();
      });
    });

    it('should log 5xx responses as errors', (done) => {
      const errorSpy = jest.spyOn(Logger.prototype, 'error');
      mockResponse.statusCode = 500;

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        expect(errorSpy).toHaveBeenCalled();
        done();
      });
    });

    it('should log query parameters', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.query = { page: '1', limit: '10' };

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = debugSpy.mock.calls[0];
        const logData = call[0];
        expect(logData.query).toEqual({ page: '1', limit: '10' });
        done();
      });
    });

    it('should log request body for POST requests', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.method = 'POST';
      mockRequest.body = { username: 'john', email: 'john@example.com' };

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = debugSpy.mock.calls[0];
        const logData = call[0];
        expect(logData.body).toEqual({
          username: 'john',
          email: 'john@example.com',
        });
        done();
      });
    });

    it('should redact sensitive fields in request body', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.method = 'POST';
      mockRequest.body = {
        username: 'john',
        password: 'secret123',
        email: 'john@example.com',
        token: 'abc123',
      };

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = debugSpy.mock.calls[0];
        const logData = call[0];
        expect(logData.body.password).toBe('***REDACTED***');
        expect(logData.body.token).toBe('***REDACTED***');
        expect(logData.body.username).toBe('john');
        done();
      });
    });

    it('should redact password-change and nested credential fields', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.method = 'PATCH';
      mockRequest.body = {
        currentPassword: 'old-secret',
        newPassword: 'new-secret',
        profile: { name: 'john', apiKey: 'k' },
        items: [{ refreshToken: 'r', title: 'ok' }],
      };

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const logData = debugSpy.mock.calls[0][0];
        expect(logData.body.currentPassword).toBe('***REDACTED***');
        expect(logData.body.newPassword).toBe('***REDACTED***');
        expect(logData.body.profile).toEqual({
          name: 'john',
          apiKey: '***REDACTED***',
        });
        expect(logData.body.items).toEqual([
          { refreshToken: '***REDACTED***', title: 'ok' },
        ]);
        expect(JSON.stringify(debugSpy.mock.calls[0][0])).not.toContain(
          'secret',
        );
        // the request body itself must not be modified
        expect(mockRequest.body.newPassword).toBe('new-secret');
        done();
      });
    });

    it('should not log body for GET requests', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.method = 'GET';
      mockRequest.body = { someData: 'test' };

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = debugSpy.mock.calls[0];
        const logData = call[0];
        expect(logData.body).toBeUndefined();
        done();
      });
    });

    it('should include client IP in log', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.socket.remoteAddress = '192.168.1.100';

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = debugSpy.mock.calls[0];
        const logData = call[0];
        expect(logData.ip).toBe('192.168.1.100');
        done();
      });
    });

    it('should log the IP Express resolved, not a raw x-forwarded-for header', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.headers['x-forwarded-for'] = '6.6.6.6';
      mockRequest.ip = '10.0.0.1';

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = debugSpy.mock.calls[0];
        const logData = call[0];
        expect(logData.ip).toBe('10.0.0.1');
        done();
      });
    });

    it('should include user agent in log', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.headers['user-agent'] = 'Mozilla/5.0';
      mockRequest.get = jest.fn((header: string) => {
        if (header === 'user-agent') return 'Mozilla/5.0';
        return undefined;
      });

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = debugSpy.mock.calls[0];
        const logData = call[0];
        expect(logData.userAgent).toBe('Mozilla/5.0');
        done();
      });
    });

    it('should log client errors as warnings, not errors', (done) => {
      const warnSpy = jest.spyOn(Logger.prototype, 'warn');
      const errorSpy = jest.spyOn(Logger.prototype, 'error');
      mockCallHandler.handle = jest
        .fn()
        .mockReturnValue(
          throwError(() => new BadRequestException('Validation failed')),
        );

      interceptor.intercept(mockContext, mockCallHandler).subscribe({
        error: () => {
          expect(errorSpy).not.toHaveBeenCalled();
          expect(warnSpy.mock.calls[0][0].msg).toContain('400');
          expect(warnSpy.mock.calls[0][0].message).toContain(
            'Validation failed',
          );
          done();
        },
      });
    });

    it('should log server errors as errors', (done) => {
      const errorSpy = jest.spyOn(Logger.prototype, 'error');
      mockCallHandler.handle = jest
        .fn()
        .mockReturnValue(
          throwError(() => new InternalServerErrorException('boom')),
        );

      interceptor.intercept(mockContext, mockCallHandler).subscribe({
        error: () => {
          expect(errorSpy.mock.calls[0][0].msg).toContain('500');
          expect(errorSpy.mock.calls[0][0].msg).toContain('[ERROR]');
          done();
        },
      });
    });

    it('should log a database conflict as a 409 warning, without a stack', (done) => {
      const warnSpy = jest.spyOn(Logger.prototype, 'warn');
      const errorSpy = jest.spyOn(Logger.prototype, 'error');
      const duplicate = Object.assign(
        new QueryFailedError('INSERT', [], new Error('duplicate key')),
        { code: '23505' },
      );
      mockCallHandler.handle = jest
        .fn()
        .mockReturnValue(throwError(() => duplicate));

      interceptor.intercept(mockContext, mockCallHandler).subscribe({
        error: () => {
          expect(errorSpy).not.toHaveBeenCalled();
          expect(warnSpy.mock.calls[0][0].msg).toContain(' 409 ');
          expect(warnSpy.mock.calls[0][0]).not.toHaveProperty('stack');
          done();
        },
      });
    });

    it('should log an unknown database error as a 500 error', (done) => {
      const errorSpy = jest.spyOn(Logger.prototype, 'error');
      mockCallHandler.handle = jest
        .fn()
        .mockReturnValue(
          throwError(
            () => new QueryFailedError('SELECT', [], new Error('broken')),
          ),
        );

      interceptor.intercept(mockContext, mockCallHandler).subscribe({
        error: () => {
          expect(errorSpy.mock.calls[0][0].msg).toContain(' 500 ');
          done();
        },
      });
    });

    it('should log errors without a status (e.g. database) as errors', (done) => {
      const errorSpy = jest.spyOn(Logger.prototype, 'error');
      mockCallHandler.handle = jest
        .fn()
        .mockReturnValue(throwError(() => new Error('connection lost')));

      interceptor.intercept(mockContext, mockCallHandler).subscribe({
        error: (err) => {
          expect(err.message).toBe('connection lost');
          expect(errorSpy.mock.calls[0][0].msg).toContain('[ERROR]');
          done();
        },
      });
    });

    it('should log PUT requests with body', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.method = 'PUT';
      mockRequest.body = { id: 1, name: 'Updated Name' };

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = debugSpy.mock.calls[0];
        const logData = call[0];
        expect(logData.body).toBeDefined();
        done();
      });
    });

    it('should log PATCH requests with body', (done) => {
      const debugSpy = jest.spyOn(Logger.prototype, 'debug');
      mockRequest.method = 'PATCH';
      mockRequest.body = { status: 'active' };

      interceptor.intercept(mockContext, mockCallHandler).subscribe(() => {
        const call = debugSpy.mock.calls[0];
        const logData = call[0];
        expect(logData.body).toBeDefined();
        done();
      });
    });
  });
});
