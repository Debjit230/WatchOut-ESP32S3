/**
 * Custom operational error class for consistent HTTP error responses.
 */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly errors?: unknown[];

  constructor(statusCode: number, message: string, errors?: unknown[]) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.name = 'ApiError';

    // Preserve proper prototype chain when targeting ES2022/CommonJS
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
