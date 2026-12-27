# Global Exception Filter Implementation

## Overview

The **HttpExceptionFilter** is a global exception handler that catches every error in the application and gives it the same response format, without exposing internal details.

## Features

✅ **Standardized Error Format** - All errors follow the same structure
✅ **Environment-Aware** - Hides sensitive details in production
✅ **Structured Logging** - Logs all exceptions with appropriate levels
✅ **Request Context** - Includes method, path, and timestamp for debugging
✅ **Security-Focused** - No stack traces or internal details exposed to clients in production

## Database errors

A second global filter, **DatabaseExceptionFilter**
(`src/common/filters/database-exception.filter.ts`), handles TypeORM's
`QueryFailedError` and returns the same response format. Errors a client can
cause become 4xx; anything else stays 500 without SQL or driver details:

| PostgreSQL code | Meaning | Status |
|---|---|---|
| `23505` | unique violation (e.g. duplicate band name) | 409 |
| `23503` | foreign-key violation | 409 |
| `22003`, `22001` | value out of range / too long for its column | 400 |
| `22021` | text with a character it can't store (NUL) | 400 |
| `40P01` | deadlock with another request; safe to retry | 409 |
| other | | 500 |

Both filters are registered in `src/main.ts`:

```typescript
// Order matters: Nest checks the last registered filter first, so database
// errors reach DatabaseExceptionFilter before the catch-all
app.useGlobalFilters(new HttpExceptionFilter(), new DatabaseExceptionFilter());
```

## Error Response Format

### Success Response Format

```json
{
  "statusCode": 400,
  "timestamp": "2025-12-11T23:05:00.000Z",
  "path": "/auth/login",
  "method": "POST",
  "message": "Validation failed" // String or array of strings
}
```

### Development Response Format (includes error type)

```json
{
  "statusCode": 400,
  "timestamp": "2025-12-11T23:05:00.000Z",
  "path": "/auth/login",
  "method": "POST",
  "message": ["Password must be at least 8 characters"],
  "error": "BadRequest"
}
```

### Production Response Format (sensitive info hidden)

```json
{
  "statusCode": 400,
  "timestamp": "2025-12-11T23:05:00.000Z",
  "path": "/auth/login",
  "method": "POST",
  "message": ["Password must be at least 8 characters"]
}
```

## Usage

The filter is **automatically applied globally** to all HTTP exceptions. No special configuration needed.

### Example: How Exceptions Are Handled

```typescript
// In your service or controller
@Post('login')
async login(@Body() loginDto: LoginDto) {
  // This BadRequestException...
  throw new BadRequestException('Invalid credentials');
  
  // ...is caught by the filter and returns:
  // {
  //   statusCode: 400,
  //   timestamp: "2025-12-11T23:05:00.000Z",
  //   path: "/login",
  //   method: "POST",
  //   message: "Invalid credentials"
  // }
}
```

## Logging Levels

The filter automatically assigns appropriate log levels:

| Status Code Range | Log Level | Use Case |
|---|---|---|
| 500+ | `error` | Server errors, stack traces included |
| 400-499 | `warn` | Client errors, validation failures |
| 200-399 | `log` | Informational (rare for exceptions) |

### Example Logs

```
[NestFactory] HttpExceptionFilter - error POST /auth/login - 500: "Database connection failed"
[NestFactory] HttpExceptionFilter - warn POST /auth/login - 401: "Invalid credentials"
```

## Security Benefits

1. **No Stack Traces in Production** - Prevents information disclosure
2. **Consistent Error Format** - Harder to exploit API via error messages
3. **Timestamp Validation** - Helps detect replay attacks
4. **Request Context** - Better audit trail

## Testing

The filter includes comprehensive unit tests:

```bash
npm run test -- src/common/filters/http-exception.filter.spec.ts
```

Tests cover:
- ✅ Error message extraction
- ✅ Status code handling
- ✅ Environment-specific responses (dev vs prod)
- ✅ Array of messages handling
- ✅ Timestamp inclusion
- ✅ Logging behavior

## What it catches

The filter has `@Catch()` with no arguments, so it handles everything the
more specific `DatabaseExceptionFilter` doesn't:

| Error | Status | Message |
|---|---|---|
| `HttpException` and subclasses (`BadRequestException`, `NotFoundException`, ...) | its status | its message |
| Client errors from Express middleware marked safe to show (`expose: true`), e.g. body-parser's 413 for a body over 100 KB or 400 for malformed JSON | their status | their message |
| Anything else (bugs, unexpected library errors) | 500 | `Internal server error`; the details and stack go to the log only |

Validation errors keep their messages in production too: they name the
field and the rule, which clients need in order to tell the user what to
fix, and contain nothing the API docs don't already show.

## File Locations

```
src/
├── common/
│   └── filters/
│       ├── http-exception.filter.ts       # Main filter implementation
│       └── http-exception.filter.spec.ts  # Unit tests
└── main.ts                                 # Filter registered here
```

## Configuration in main.ts

```typescript
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Register the global filters; the catch-all first (see above)
  app.useGlobalFilters(new HttpExceptionFilter(), new DatabaseExceptionFilter());
  
  // ... rest of bootstrap
}
```

## Best Practices

1. ✅ Always throw `HttpException` subclasses in controllers/services
2. ✅ Provide meaningful error messages (helps with debugging)
3. ✅ Use appropriate status codes (400 for validation, 401 for auth, 404 for not found)
4. ✅ Log sensitive operations separately from HTTP responses
5. ✅ Include request IDs in logs for correlation (future enhancement)

## Future Enhancements

- Add request ID tracking for better correlation
- Implement rate limiting per error type
- Add metrics/monitoring integration
- Support custom error codes
- Implement error tracking (Sentry/DataDog integration)
