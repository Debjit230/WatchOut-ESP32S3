const DEFAULT_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Safely converts an unknown thrown value into a human-readable message.
 * Never returns "[object Object]".
 */
export function getErrorMessage(
  error: unknown,
  fallback: string = DEFAULT_ERROR_MESSAGE
): string {
  if (error instanceof Error) {
    const msg = error.message.trim();
    if (msg && msg !== '[object Object]') {
      return msg;
    }
    return fallback;
  }

  if (typeof error === 'string') {
    const msg = error.trim();
    if (msg && msg !== '[object Object]') {
      return msg;
    }
    return fallback;
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const candidate = (error as { message?: unknown }).message;
    if (typeof candidate === 'string') {
      const msg = candidate.trim();
      if (msg && msg !== '[object Object]') {
        return msg;
      }
    }
  }

  return fallback;
}
