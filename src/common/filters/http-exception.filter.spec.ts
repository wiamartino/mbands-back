import { HttpException, HttpStatus, BadRequestException } from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;

  beforeEach(() => {
    filter = new HttpExceptionFilter();
  });

  it('should be defined', () => {
    expect(filter).toBeDefined();
  });

  describe('catch', () => {
    let mockResponse;
    let mockRequest;
    let mockHost;

    beforeEach(() => {
      mockResponse = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      };

      mockRequest = {
        url: '/test',
        method: 'POST',
      };

      mockHost = {
        switchToHttp: jest.fn().mockReturnValue({
          getResponse: jest.fn().mockReturnValue(mockResponse),
          getRequest: jest.fn().mockReturnValue(mockRequest),
        }),
      };
    });

    it('should handle BadRequestException correctly', () => {
      const exception = new BadRequestException('Validation failed');

      filter.catch(exception, mockHost as any);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: HttpStatus.BAD_REQUEST,
          path: '/test',
          method: 'POST',
          message: 'Validation failed',
        }),
      );
    });

    it('should include timestamp in response', () => {
      const exception = new BadRequestException('Test error');
      const beforeCall = new Date();

      filter.catch(exception, mockHost as any);

      const callArg = mockResponse.json.mock.calls[0][0];
      const timestamp = new Date(callArg.timestamp);

      expect(timestamp.getTime()).toBeGreaterThanOrEqual(beforeCall.getTime());
    });

    it('should not include error field in production', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const exception = new BadRequestException({
        message: 'Validation failed',
        error: 'BadRequest',
      });

      filter.catch(exception, mockHost as any);

      const callArg = mockResponse.json.mock.calls[0][0];
      expect(callArg.error).toBeUndefined();

      process.env.NODE_ENV = originalEnv;
    });

    it('should include error field in development', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      const exception = new BadRequestException({
        message: 'Validation failed',
        error: 'BadRequest',
      });

      filter.catch(exception, mockHost as any);

      const callArg = mockResponse.json.mock.calls[0][0];
      expect(callArg.error).toBeDefined();

      process.env.NODE_ENV = originalEnv;
    });

    it('should handle array of messages', () => {
      const messages = ['Field is required', 'Field must be a number'];
      const exception = new BadRequestException(messages);

      filter.catch(exception, mockHost as any);

      const callArg = mockResponse.json.mock.calls[0][0];
      expect(Array.isArray(callArg.message)).toBe(true);
      expect(callArg.message).toEqual(messages);
    });

    it('should handle 500 status with error logging', () => {
      const exception = new HttpException(
        'Internal Server Error',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );

      filter.catch(exception, mockHost as any);

      expect(mockResponse.status).toHaveBeenCalledWith(
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    });

    const sentBody = () => mockResponse.json.mock.calls[0][0];

    it('gives client errors from Express middleware the same shape', () => {
      // What body-parser throws for a body over its size limit
      const tooLarge = Object.assign(new Error('request entity too large'), {
        status: 413,
        statusCode: 413,
        expose: true,
        type: 'entity.too.large',
      });

      filter.catch(tooLarge, mockHost as any);

      expect(mockResponse.status).toHaveBeenCalledWith(413);
      expect(sentBody()).toEqual(
        expect.objectContaining({
          statusCode: 413,
          message: 'request entity too large',
          path: '/test',
          method: 'POST',
          timestamp: expect.any(String),
        }),
      );
    });

    it('turns unexpected errors into a generic 500 without internal details', () => {
      jest.spyOn(filter['logger'], 'error').mockImplementation(() => {});
      const secret = new TypeError(
        "Cannot read properties of undefined (reading 'password')",
      );

      filter.catch(secret, mockHost as any);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(sentBody()).toEqual(
        expect.objectContaining({
          statusCode: 500,
          message: 'Internal server error',
          timestamp: expect.any(String),
        }),
      );
      expect(JSON.stringify(sentBody())).not.toContain('password');
      // ...but the details are logged
      expect(filter['logger'].error).toHaveBeenCalledWith(
        expect.stringContaining('500'),
        secret.stack,
      );
    });

    it('does not trust a status on an error that is not marked safe to show', () => {
      jest.spyOn(filter['logger'], 'error').mockImplementation(() => {});
      const internal = Object.assign(new Error('upstream said: db password'), {
        status: 404,
      });

      filter.catch(internal, mockHost as any);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(sentBody().message).toBe('Internal server error');
    });

    it('handles values that are not errors', () => {
      jest.spyOn(filter['logger'], 'error').mockImplementation(() => {});
      filter.catch('boom' as unknown, mockHost as any);
      filter.catch(null as unknown, mockHost as any);
      expect(mockResponse.status).toHaveBeenNthCalledWith(1, 500);
      expect(mockResponse.status).toHaveBeenNthCalledWith(2, 500);
    });
  });
});
