import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError';

interface ErrorResponseBody {
  success: false;
  message: string;
  errors?: unknown[];
}

/**
 * Global Express error-handling middleware.
 * Produces a consistent JSON error response:
 * { "success": false, "message": "...", "errors": [...optional] }
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  let statusCode = 500;
  let message = 'Internal Server Error';
  let errors: unknown[] | undefined;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (err.message) {
    message = err.message;
  }

  console.error(`[Error] ${statusCode} - ${message}`);

  const body: ErrorResponseBody = {
    success: false,
    message,
    ...(errors && errors.length > 0 ? { errors } : {}),
  };

  res.status(statusCode).json(body);
}
