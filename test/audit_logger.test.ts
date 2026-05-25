import * as fs from 'fs';
import * as path from 'path';
import { AuditLogger, AuditLogEntry } from '../src/output/audit_logger';
import { OverlapResult } from '../src/engine/overlap_detector';

// Mock Date
const MOCK_NOW = new Date('2026-05-25T12:00:00.000Z');
jest.useFakeTimers();
jest.setSystemTime(MOCK_NOW);

describe('AuditLogger', () => {
  // Use absolute path to avoid __dirname issues in Jest/ts-jest
  const testLogDir = path.join(process.cwd(), 'test', 'test_logs_audit');

  beforeEach(() => {
    // Ensure directory exists before each test
    if (!fs.existsSync(testLogDir)) {
      fs.mkdirSync(testLogDir, { recursive: true });
    }
    // Clear existing logs before each test
    const files = fs.readdirSync(testLogDir).filter(f => f.startsWith('audit_'));
    for (const file of files) {
      fs.unlinkSync(path.join(testLogDir, file));
    }
    jest.clearAllMocks();
  });

  afterEach(() => {
    // Clean up test logs after each test
    if (fs.existsSync(testLogDir)) {
      try {
        const files = fs.readdirSync(testLogDir).filter(f => f.startsWith('audit_'));
        for (const file of files) {
          fs.unlinkSync(path.join(testLogDir, file));
        }
      } catch {
        // ignore
      }
    }
  });

  const createMockRequest = () => ({
    patient_id: 'P00123456789',
    current_drugs: [{ drug_code: 'C10AA01', drug_name: '阿托伐他汀钙片', dosage: '20mg' }],
    time_window_days: 30,
  });

  const createMockOverlapResult = (): OverlapResult => ({
    state: 'DETECTED',
    patient_id: 'P00123456789',
    overlap_drugs: [
      {
        drug_name: '立普妥（阿托伐他汀钙片）',
        other_hospital: '市第一医院',
        last_prescribe_date: '2026-05-20',
        total_dosage: '20mg×1次/日',
      },
    ],
    query_time_ms: 150,
  });

  describe('logQuery', () => {
    it('should create log directory if not exists', async () => {
      // Ensure dir doesn't exist
      if (fs.existsSync(testLogDir)) {
        fs.rmSync(testLogDir, { recursive: true, force: true });
      }
      expect(fs.existsSync(testLogDir)).toBe(false);

      const logger = new AuditLogger(testLogDir);
      const logPath = path.join(testLogDir, 'audit_20260525.log');

      await logger.logQuery(createMockRequest(), createMockOverlapResult(), '修改处方');

      expect(fs.existsSync(testLogDir)).toBe(true);
      expect(fs.existsSync(logPath)).toBe(true);
    });

    it('should write audit log entry with all required fields', async () => {
      const logger = new AuditLogger(testLogDir);
      await logger.logQuery(createMockRequest(), createMockOverlapResult(), '修改处方');

      const logPath = path.join(testLogDir, 'audit_20260525.log');
      const content = fs.readFileSync(logPath, 'utf-8');
      const entry = JSON.parse(content.trim());

      expect(entry.timestamp).toBe('2026-05-25T12:00:00.000Z');
      // P00123456789 has 12 chars, 12-4=8 masked, 4 visible -> ********6789
      expect(entry.patient_id_masked).toBe('********6789');
      expect(entry.overlap_count).toBe(1);
      expect(entry.doctor_decision).toBe('修改处方');
      expect(entry.query_time_ms).toBe(150);
      expect(entry.error).toBeUndefined();
    });

    it('should mask patient ID correctly - keep last 4 digits', async () => {
      const logger = new AuditLogger(testLogDir);
      await logger.logQuery(createMockRequest(), createMockOverlapResult(), '修改处方');

      const logPath = path.join(testLogDir, 'audit_20260525.log');
      const content = fs.readFileSync(logPath, 'utf-8');
      const entry = JSON.parse(content.trim());

      // P00123456789 has 12 chars, 12-4=8 masked, 4 visible -> ********6789
      expect(entry.patient_id_masked).toBe('********6789');
    });

    it('should mask patient ID correctly - handle short IDs', async () => {
      const logger = new AuditLogger(testLogDir);
      const shortRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_code: 'C10AA01', drug_name: '阿托伐他汀钙片', dosage: '20mg' }],
        time_window_days: 30,
      };
      await logger.logQuery(shortRequest, createMockOverlapResult(), '修改处方');

      const logPath = path.join(testLogDir, 'audit_20260525.log');
      const content = fs.readFileSync(logPath, 'utf-8');
      const entry = JSON.parse(content.trim());

      expect(entry.patient_id_masked).toBe('****');
    });

    it('should include error field when present', async () => {
      const logger = new AuditLogger(testLogDir);
      const resultWithError: OverlapResult = {
        ...createMockOverlapResult(),
        error: 'EHR查询超时',
      };
      await logger.logQuery(createMockRequest(), resultWithError, '坚持原处方');

      const logPath = path.join(testLogDir, 'audit_20260525.log');
      const content = fs.readFileSync(logPath, 'utf-8');
      const entry = JSON.parse(content.trim());

      expect(entry.error).toBe('EHR查询超时');
    });

    it('should append to existing log file', async () => {
      const logger = new AuditLogger(testLogDir);

      await logger.logQuery(createMockRequest(), createMockOverlapResult(), '修改处方');
      await logger.logQuery(
        { ...createMockRequest(), patient_id: 'P002' },
        { ...createMockOverlapResult(), patient_id: 'P002' },
        '坚持原处方'
      );

      const logPath = path.join(testLogDir, 'audit_20260525.log');
      const content = fs.readFileSync(logPath, 'utf-8');
      const lines = content.trim().split('\n');

      expect(lines.length).toBe(2);
    });

    it('should create new log file with date-based naming', async () => {
      const logger = new AuditLogger(testLogDir);
      await logger.logQuery(createMockRequest(), createMockOverlapResult(), '修改处方');

      const files = fs.readdirSync(testLogDir).filter(f => f.startsWith('audit_') && f.endsWith('.log'));
      expect(files).toContain('audit_20260525.log');
    });
  });

  describe('readLogs', () => {
    it('should read and parse audit logs', async () => {
      const logger = new AuditLogger(testLogDir);
      await logger.logQuery(createMockRequest(), createMockOverlapResult(), '修改处方');

      const logs = logger.readLogs();
      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0]).toHaveProperty('timestamp');
      expect(logs[0]).toHaveProperty('patient_id_masked');
    });

    it('should filter logs by date range', async () => {
      const logger = new AuditLogger(testLogDir);
      await logger.logQuery(createMockRequest(), createMockOverlapResult(), '修改处方');

      const logs = logger.readLogs('2026-05-01', '2026-05-31');
      expect(logs.length).toBeGreaterThan(0);
    });

    it('should return empty array when no logs exist', () => {
      const emptyLogDir = path.join(process.cwd(), 'test', 'test_logs_empty');
      if (fs.existsSync(emptyLogDir)) {
        fs.rmSync(emptyLogDir, { recursive: true, force: true });
      }
      fs.mkdirSync(emptyLogDir, { recursive: true });
      const logger = new AuditLogger(emptyLogDir);
      const logs = logger.readLogs();
      expect(logs.length).toBe(0);
      fs.rmSync(emptyLogDir, { recursive: true, force: true });
    });
  });

  describe('edge cases', () => {
    it('should handle zero overlap count', async () => {
      const logger = new AuditLogger(testLogDir);
      const noOverlapResult: OverlapResult = {
        state: 'NO_OVERLAP',
        patient_id: 'P00123456789',
        overlap_drugs: [],
        query_time_ms: 100,
      };
      await logger.logQuery(createMockRequest(), noOverlapResult, '直接通过');

      const logPath = path.join(testLogDir, 'audit_20260525.log');
      const content = fs.readFileSync(logPath, 'utf-8');
      const entry = JSON.parse(content.trim());

      expect(entry.overlap_count).toBe(0);
    });

    it('should handle unicode in doctor decision', async () => {
      const logger = new AuditLogger(testLogDir);
      await logger.logQuery(createMockRequest(), createMockOverlapResult(), '坚持原处方，因患者要求使用进口药');

      const logPath = path.join(testLogDir, 'audit_20260525.log');
      const content = fs.readFileSync(logPath, 'utf-8');
      const entry = JSON.parse(content.trim());

      expect(entry.doctor_decision).toBe('坚持原处方，因患者要求使用进口药');
    });
  });
});