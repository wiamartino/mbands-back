import { existsSync, readFileSync } from 'fs';

export interface DatabaseSsl {
  rejectUnauthorized: boolean;
  ca?: string;
  key?: string;
  cert?: string;
}

/**
 * TLS settings for the database connection from the DB_SSL* variables, or
 * undefined unless DB_SSL is "true". Used by the app and by the migrations
 * (data-source.ts), so both connect the same way.
 */
export function databaseSsl(
  env: NodeJS.ProcessEnv = process.env,
): DatabaseSsl | undefined {
  if (env.DB_SSL !== 'true') {
    return undefined;
  }
  return {
    rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
    ca: readPem(env, 'DB_SSL_CA'),
    key: readPem(env, 'DB_SSL_KEY'),
    cert: readPem(env, 'DB_SSL_CERT'),
  };
}

/** A PEM file's path, or the PEM text itself. The text is never logged. */
function readPem(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = env[name]?.trim();
  if (!value) {
    return undefined;
  }
  if (value.includes('-----BEGIN')) {
    return value;
  }
  if (!existsSync(value)) {
    throw new Error(
      `${name} must be the path of a readable PEM file, or the PEM text itself`,
    );
  }
  return readFileSync(value, 'utf8');
}
