import {
  catchUnhandledErrors,
  withRetry,
  EhrTimeoutError,
  ParseError,
} from '../src/errors';

describe('Errors', () => {
  describe('catchUnhandledErrors', () => {
    it('should return result when no error', () => {
      const result = catchUnhandledErrors(() => 42, -1);
      expect(result).toBe(42);
    });

    it('should return fallback when error occurs', () => {
      const result = catchUnhandledErrors(
        () => {
          throw new Error('test error');
        },
        -1
      );
      expect(result).toBe(-1);
    });

    it('should call onError callback when error occurs', () => {
      const mockCallback = jest.fn();
      catchUnhandledErrors(
        () => {
          throw new Error('test error');
        },
        -1,
        mockCallback
      );
      expect(mockCallback).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should work with sync error', () => {
      const result = catchUnhandledErrors(
        () => {
          throw new Error('sync error');
        },
        'fallback'
      );
      expect(result).toBe('fallback');
    });
  });

  describe('withRetry', () => {
    it('should return result on first success', async () => {
      const fn = jest.fn().mockResolvedValue('success');
      const result = await withRetry(fn, 2, 100);
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure and succeed', async () => {
      const fn = jest
        .fn()
        .mockRejectedValueOnce(new Error('fail 1'))
        .mockResolvedValue('success');
      const result = await withRetry(fn, 2, 10);
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should throw after max retries', async () => {
      const fn = jest.fn().mockRejectedValue(new Error('always fail'));
      await expect(withRetry(fn, 2, 10)).rejects.toThrow('always fail');
      expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
    });

    it('should work with non-Error thrown', async () => {
      const fn = jest.fn().mockRejectedValue('string error');
      await expect(withRetry(fn, 1, 10)).rejects.toThrow('string error');
    });
  });

  describe('Error classes', () => {
    it('should create EhrTimeoutError with correct properties', () => {
      const error = new EhrTimeoutError('custom message');
      expect(error.name).toBe('EhrTimeoutError');
      expect(error.code).toBe('EHR_TIMEOUT');
      expect(error.message).toBe('custom message');
    });

    it('should create ParseError with correct name', () => {
      const error = new ParseError('parse failed');
      expect(error.name).toBe('ParseError');
      expect(error.message).toBe('parse failed');
    });
  });
});