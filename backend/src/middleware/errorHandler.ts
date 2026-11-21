import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { config } from '../config';

const SECRET_KEYS = /pass(word)?|token|secret|otp|code|authorization|card|cvv/i;

/** Copy of a request body with secret-looking fields removed, safe for logs. */
export function redact(body: unknown, depth = 0): unknown {
  if (!body || typeof body !== 'object' || depth > 4) return body;
  if (Array.isArray(body)) return body.slice(0, 20).map((v) => redact(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body as Record<string, unknown>)) {
    out[k] = SECRET_KEYS.test(k) ? '[redacted]' : redact(v, depth + 1);
  }
  return out;
}

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
  isOperational?: boolean;
}

export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  next: NextFunction
) {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

  // Log error
  logger.error({
    message: err.message,
    stack: err.stack,
    statusCode,
    url: req.url,
    method: req.method,
    body: redact(req.body),
    requestId: (req as any).id,
    user: req.user?.userId,
  });

  // Don't expose internal errors in production
  const errorResponse: any = {
    error: statusCode === 500 && config.env === 'production'
      ? 'Internal server error'
      : message,
    statusCode,
  };

  // Include stack trace in development
  if (config.env === 'development') {
    errorResponse.stack = err.stack;
  }

  res.status(statusCode).json(errorResponse);
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    error: 'Not found',
    statusCode: 404,
    path: req.path,
  });
}

// Async wrapper for route handlers
export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => unknown) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Create custom error
export function createError(message: string, statusCode: number = 500): AppError {
  const error: AppError = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  return error;
}

