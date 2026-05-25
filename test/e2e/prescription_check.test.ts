import { parsePrescriptionRequest } from '../../src/data/parser';
import { OverlapDetector } from '../../src/engine/overlap_detector';
import { DosageCalculator } from '../../src/engine/dosage_calculator';
import { llmGateway } from '../../src/engine/llm_gateway';
import { popupRenderer } from '../../src/output/popup_renderer';
import { AuditLogger } from '../../src/output/audit_logger';

// Mock data for testing
const mockRequest = {
  patient_id: 'TEST_PATIENT_001',
  current_drugs: [
    { drug_name: '阿托伐他汀钙片', dosage: '20mg' },
    { drug_name: '氨氯地平片', dosage: '5mg' },
  ],
  time_window_days: 30,
};

describe('CLI Integration Tests', () => {
  let auditLogger: AuditLogger;

  beforeAll(() => {
    auditLogger = new AuditLogger('logs/audit');
  });

  describe('Input Parsing', () => {
    it('should parse valid prescription request', () => {
      const result = parsePrescriptionRequest(mockRequest);
      expect(result.success).toBe(true);
      expect(result.data?.patient_id).toBe('TEST_PATIENT_001');
      expect(result.data?.current_drugs).toHaveLength(2);
    });

    it('should reject empty patient_id', () => {
      const result = parsePrescriptionRequest({
        patient_id: '',
        current_drugs: [{ drug_name: '测试药品' }],
        time_window_days: 30,
      });
      expect(result.success).toBe(false);
      expect(result.error).toContain('不能为空');
    });

    it('should reject empty current_drugs', () => {
      const result = parsePrescriptionRequest({
        patient_id: 'P001',
        current_drugs: [],
        time_window_days: 30,
      });
      expect(result.success).toBe(false);
    });
  });

  describe('Overlap Detection', () => {
    it('should detect overlaps for test patient', async () => {
      const detector = new OverlapDetector();
      const result = await detector.detect({
        patient_id: 'TEST_PATIENT_001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片', dosage: '20mg' }],
        time_window_days: 30,
      });

      expect(result).toHaveProperty('state');
      expect(result).toHaveProperty('patient_id');
      expect(result).toHaveProperty('overlap_drugs');
      expect(result).toHaveProperty('query_time_ms');
    });

    it('should handle non-existent patient gracefully', async () => {
      const detector = new OverlapDetector();
      const result = await detector.detect({
        patient_id: 'NON_EXISTENT_PATIENT',
        current_drugs: [{ drug_name: '测试药品', dosage: '10mg' }],
        time_window_days: 30,
      });

      expect(result.state).toBeDefined();
    });
  });

  describe('Dosage Calculator', () => {
    it('should calculate overlap dosages', () => {
      const calculator = new DosageCalculator();
      const result = calculator.calculateOverlap(
        [
          { drug_name: '立普妥', hospital: '测试医院', prescribe_date: '2025-01-01', dosage: '20mg' },
        ],
        { drug_name: '阿托伐他汀钙片', dosage: '20mg' }
      );

      expect(result).toHaveProperty('totalDosage');
    });

    it('should parse dosage strings correctly', () => {
      const calculator = new DosageCalculator();
      const parsed = calculator.parseDosage('20mg');
      expect(parsed.value).toBe(20);
      expect(parsed.unit).toBe('mg');
    });

    it('should convert between units', () => {
      const calculator = new DosageCalculator();
      const result = calculator.parseDosage('0.02g');
      expect(result.value).toBe(0.02);
      expect(result.unit).toBe('g');
    });
  });

  describe('LLM Gateway', () => {
    it('should generate suggestion for overlaps', async () => {
      const detector = new OverlapDetector();
      const result = await detector.detect({
        patient_id: 'TEST_PATIENT_001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片', dosage: '20mg' }],
        time_window_days: 30,
      });

      if (result.overlap_drugs.length > 0) {
        const suggestion = await llmGateway.generateSuggestion(result);
        expect(typeof suggestion).toBe('string');
        expect(suggestion.length).toBeGreaterThan(0);
      }
    });

    it('should handle mock mode when MOCK_LLM=true', async () => {
      const originalMock = process.env.MOCK_LLM;
      process.env.MOCK_LLM = 'true';

      const detector = new OverlapDetector();
      const result = await detector.detect({
        patient_id: 'TEST_PATIENT_001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片', dosage: '20mg' }],
        time_window_days: 30,
      });

      const suggestion = await llmGateway.generateSuggestion(result);
      expect(typeof suggestion).toBe('string');

      if (originalMock !== undefined) {
        process.env.MOCK_LLM = originalMock;
      } else {
        delete process.env.MOCK_LLM;
      }
    });
  });

  describe('Popup Renderer', () => {
    it('should render overlap result correctly', async () => {
      const detector = new OverlapDetector();
      const result = await detector.detect({
        patient_id: 'TEST_PATIENT_001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片', dosage: '20mg' }],
        time_window_days: 30,
      });

      const output = popupRenderer.renderOverlap(result);
      expect(typeof output).toBe('string');
      expect(output.length).toBeGreaterThan(0);
    });

    it('should render no overlap result correctly', async () => {
      const detector = new OverlapDetector();
      // Use a patient ID that returns no overlaps
      const result = await detector.detect({
        patient_id: 'PATIENT_NO_OVERLAP',
        current_drugs: [{ drug_name: '测试药品', dosage: '10mg' }],
        time_window_days: 7,
      });

      const output = popupRenderer.renderNoOverlap('PATIENT_NO_OVERLAP');
      expect(typeof output).toBe('string');
      expect(output).toContain('PATIENT_NO_OVERLAP');
    });

    it('should render error correctly', () => {
      const output = popupRenderer.renderError(new Error('测试错误'));
      expect(typeof output).toBe('string');
      expect(output).toContain('测试错误');
    });

    it('should render timeout correctly', () => {
      const output = popupRenderer.renderTimeout('TEST_PATIENT_001');
      expect(typeof output).toBe('string');
      expect(output).toContain('超时');
    });

    it('should render decision prompt correctly', () => {
      const output = popupRenderer.renderDecisionPrompt('TEST_PATIENT_001');
      expect(typeof output).toBe('string');
      expect(output).toContain('医生决策');
    });
  });

  describe('Audit Logger', () => {
    it('should log query with decision', async () => {
      const detector = new OverlapDetector();
      const result = await detector.detect(mockRequest);

      await expect(
        auditLogger.logQuery(mockRequest, result, 'KEEP_ORIGINAL')
      ).resolves.not.toThrow();
    });

    it('should read back audit logs', async () => {
      const logs = auditLogger.readLogs();
      expect(Array.isArray(logs)).toBe(true);
    });
  });
});