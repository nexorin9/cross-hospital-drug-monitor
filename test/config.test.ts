import { getConfig, resetConfig } from '../src/config';

describe('Config', () => {
  beforeEach(() => {
    resetConfig();
  });

  it('should return default config values', () => {
    const config = getConfig();
    expect(config.ehrApiUrl).toBe('http://localhost:8080/ehr');
    expect(config.ehrTimeoutMs).toBe(5000);
    expect(config.mockLlm).toBe(true);
    expect(config.mockEhr).toBe(true);
    expect(config.logDir).toContain('logs');
  });

  it('should return singleton instance', () => {
    const config1 = getConfig();
    const config2 = getConfig();
    expect(config1).toBe(config2);
  });

  it('should reset config between tests', () => {
    const config1 = getConfig();
    resetConfig();
    const config2 = getConfig();
    expect(config1).not.toBe(config2);
  });

  it('should validate positive timeout', () => {
    const config = getConfig();
    expect(config.ehrTimeoutMs).toBeGreaterThan(0);
  });

  it('should have all required fields', () => {
    const config = getConfig();
    expect(config).toHaveProperty('ehrApiUrl');
    expect(config).toHaveProperty('ehrTimeoutMs');
    expect(config).toHaveProperty('ehrApiToken');
    expect(config).toHaveProperty('mockLlm');
    expect(config).toHaveProperty('mockEhr');
    expect(config).toHaveProperty('logDir');
    expect(config).toHaveProperty('logMaxSizeBytes');
    expect(config).toHaveProperty('logMaxFiles');
    expect(config).toHaveProperty('colorEnabled');
  });
});