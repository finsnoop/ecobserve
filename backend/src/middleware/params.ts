import type { Router } from 'express';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Route parameters that hold UUID primary keys. */
export const UUID_PARAMS = ['id', 'eventId', 'clientId', 'userId', 'footprintId', 'requestId', 'incentiveId'] as const;

/**
 * Reject malformed ids with 400 before they reach the database. Without this, Postgres raises
 * "invalid input syntax for type uuid" and the route's catch-all answers 500.
 */
export function uuidParams(router: Router, names: readonly string[] = UUID_PARAMS): Router {
  for (const name of names) {
    router.param(name, (_req, res, next, value) => {
      if (UUID.test(String(value))) return next();
      res.status(400).json({ error: `Invalid ${name}` });
    });
  }
  return router;
}
