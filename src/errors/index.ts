// Error codes for EHR operations
export const EHR_TIMEOUT = 'EHR_TIMEOUT';
export const EHR_AUTH_FAILED = 'EHR_AUTH_FAILED';

export class EhrTimeoutError extends Error {
  code = EHR_TIMEOUT;
  constructor(message: string = 'EHR query timeout') {
    super(message);
    this.name = 'EhrTimeoutError';
  }
}

export class AuthFailedError extends Error {
  code = EHR_AUTH_FAILED;
  constructor(message: string = 'EHR authentication failed') {
    super(message);
    this.name = 'AuthFailedError';
  }
}

export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParseError';
  }
}

export class OverlapDetectorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OverlapDetectorError';
  }
}

/**
 * Global error handler - catches unhandled errors and logs them
 * Returns a fallback value to allow the program to continue
 */
export function catchUnhandledErrors<T>(
  fn: () => T,
  fallback: T,
  onError?: (error: Error) => void
): T {
  try {
    return fn();
  } catch (error) {
    if (error instanceof Error) {
      console.error(`[Unhandled Error] ${error.name}: ${error.message}`);
      onError?.(error);
    } else {
      console.error('[Unhandled Error] Unknown error occurred');
    }
    return fallback;
  }
}

/**
 * Retry mechanism for EHR queries
 * @param fn - Function to retry
 * @param maxRetries - Maximum number of retries (default 2)
 * @param intervalMs - Interval between retries in milliseconds (default 1000)
 * @returns Result of the function call
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 2,
  intervalMs: number = 1000
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < maxRetries) {
        console.warn(`Attempt ${attempt + 1} failed, retrying in ${intervalMs}ms...`);
        await sleep(intervalMs);
      }
    }
  }

  throw lastError || new Error('Retry failed');
}

/**
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Create a degraded result for EHR timeout scenarios
 * Returns empty result with user-friendly message
 */
export function createDegradedResult<T>(message: string): T {
  // This function is used to create fallback results
  // In practice, the caller would define the shape of the degraded result
  throw new EhrTimeoutError(message);
}