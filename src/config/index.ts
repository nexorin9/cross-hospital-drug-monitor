import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Load .env file if it exists
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

// Configuration interface
export interface Config {
  ehrApiUrl: string;
  ehrTimeoutMs: number;
  ehrApiToken: string;
  mockLlm: boolean;
  mockEhr: boolean;
  logDir: string;
  logMaxSizeBytes: number;
  logMaxFiles: number;
  colorEnabled: boolean;
}

// Default configuration
const defaults: Config = {
  ehrApiUrl: process.env.EHR_API_URL || 'http://localhost:8080/ehr',
  ehrTimeoutMs: parseInt(process.env.EHR_TIMEOUT_MS || '5000', 10),
  ehrApiToken: process.env.EHR_API_TOKEN || '',
  mockLlm: process.env.MOCK_LLM !== 'false',
  mockEhr: process.env.MOCK_EHR !== 'false',
  logDir: process.env.LOG_DIR || path.resolve(process.cwd(), 'logs'),
  logMaxSizeBytes: parseInt(process.env.LOG_MAX_SIZE_BYTES || '5242880', 10), // 5MB
  logMaxFiles: parseInt(process.env.LOG_MAX_FILES || '10', 10),
  colorEnabled: process.env.COLOR_ENABLED !== 'false',
};

// Validate required fields
export function validateConfig(config: Config): void {
  const errors: string[] = [];

  if (!config.ehrApiUrl) {
    errors.push('EHR_API_URL is required');
  }

  if (isNaN(config.ehrTimeoutMs) || config.ehrTimeoutMs <= 0) {
    errors.push('EHR_TIMEOUT_MS must be a positive number');
  }

  if (errors.length > 0) {
    throw new Error(`Configuration validation failed: ${errors.join(', ')}`);
  }
}

// Create and validate config singleton
let configInstance: Config | null = null;

export function getConfig(): Config {
  if (!configInstance) {
    configInstance = { ...defaults };
    // Allow environment variables to override
    configInstance = {
      ehrApiUrl: process.env.EHR_API_URL || defaults.ehrApiUrl,
      ehrTimeoutMs: parseInt(process.env.EHR_TIMEOUT_MS || String(defaults.ehrTimeoutMs), 10),
      ehrApiToken: process.env.EHR_API_TOKEN || defaults.ehrApiToken,
      mockLlm: process.env.MOCK_LLM !== 'false',
      mockEhr: process.env.MOCK_EHR !== 'false',
      logDir: process.env.LOG_DIR || defaults.logDir,
      logMaxSizeBytes: parseInt(process.env.LOG_MAX_SIZE_BYTES || String(defaults.logMaxSizeBytes), 10),
      logMaxFiles: parseInt(process.env.LOG_MAX_FILES || String(defaults.logMaxFiles), 10),
      colorEnabled: process.env.COLOR_ENABLED !== 'false',
    };
    validateConfig(configInstance);
  }
  return configInstance;
}

export function resetConfig(): void {
  configInstance = null;
}