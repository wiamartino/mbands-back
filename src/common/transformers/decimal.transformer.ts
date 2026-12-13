import { ValueTransformer } from 'typeorm';

/**
 * PostgreSQL returns numeric/decimal columns as strings (to keep their
 * precision); this turns them back into numbers. Safe for money values with
 * 2 decimals, which fit well within a double's precision.
 */
export const decimalTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? value : Number(value),
};
