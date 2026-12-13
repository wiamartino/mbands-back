/**
 * Reads a numeric environment variable. Unset or empty means `fallback`;
 * 0 is a real value (unlike `Number(x) || fallback`). A value that is not a
 * number stops startup instead of being silently replaced.
 */
export function envNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new Error(
      `Environment variable ${name} must be a number, got "${raw}"`,
    );
  }
  return value;
}
