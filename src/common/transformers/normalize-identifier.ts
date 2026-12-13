import { Transform } from 'class-transformer';

/**
 * Usernames and emails are case-insensitive: "Alice" and "alice" are the
 * same account. Stored and looked up trimmed and in lower case.
 */
export function normalizeIdentifier(value: string): string {
  return value.trim().toLowerCase();
}

/** DTO decorator applying normalizeIdentifier before validation. */
export const NormalizeIdentifier = () =>
  Transform(({ value }) =>
    typeof value === 'string' ? normalizeIdentifier(value) : value,
  );
