import * as Joi from 'joi';

/**
 * A token lifetime such as "15m", "7d" or "2 hours": a positive number with
 * a unit, in the format jsonwebtoken reads. A bare number is refused: it
 * would be read as milliseconds, so "3600" would mean 3.6 seconds.
 */
export const TOKEN_LIFETIME = Joi.string()
  .pattern(
    /^(\d+(\.\d+)?|\.\d+) *(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)$/i,
  )
  .messages({
    'string.pattern.base':
      '{{#label}} must be a number with a unit, e.g. "15m", "7d" or "2 hours"',
  });
