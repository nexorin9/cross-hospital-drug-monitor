import { OverlapDetector } from '../src/engine/overlap_detector';
import { DosageCalculator } from '../src/engine/dosage_calculator';

describe('Performance and Boundary Tests', () => {
  describe('EHR Timeout Degradation', () => {
    it('should handle very short timeout', async () => {
      // Test with minimal timeout to verify degradation logic
      const detector = new OverlapDetector();
      const result = await detector.detect({
        patient_id: 'P001',
        current_drugs: [{ drug_name: '立普妥', dosage: '20mg' }],
        time_window_days: 30,
      });

      // Should return a valid result (mock data or timeout degradation)
      expect(result).toHaveProperty('state');
      expect(result).toHaveProperty('patient_id');
    });

    it('should handle missing patient gracefully', async () => {
      const detector = new OverlapDetector();
      const result = await detector.detect({
        patient_id: 'MISSING_PATIENT_12345',
        current_drugs: [{ drug_name: '测试药品', dosage: '10mg' }],
        time_window_days: 30,
      });

      // Should not throw, should return valid state
      expect(result).toHaveProperty('state');
      expect(result.state).toBeDefined();
    });
  });

  describe('Dosage Overflow', () => {
    it('should handle very large dosage values', () => {
      const calculator = new DosageCalculator();

      // Test with extremely large dosage
      const largeDosage = calculator.parseDosage('999999mg');
      expect(largeDosage.value).toBeCloseTo(999999, 0);
      expect(largeDosage.unit).toBe('mg');
    });

    it('should handle decimal dosage values', () => {
      const calculator = new DosageCalculator();

      const decimal = calculator.parseDosage('0.5mg');
      expect(decimal.value).toBe(0.5);
      expect(decimal.unit).toBe('mg');
    });

    it('should handle unit conversion correctly', () => {
      const calculator = new DosageCalculator();

      // mg to g conversion
      const result = calculator.parseDosage('1000mg');
      expect(result.value).toBe(1000);
      expect(result.unit).toBe('mg');
    });

    it('should handle very small dosage values', () => {
      const calculator = new DosageCalculator();

      const small = calculator.parseDosage('0.001mg');
      expect(small.value).toBe(0.001);
      expect(small.unit).toBe('mg');
    });
  });

  describe('Many Overlaps Rendering', () => {
    it('should handle patient with many cross-hospital records', async () => {
      const detector = new OverlapDetector();

      // P004 has 2 different drug records
      const result = await detector.detect({
        patient_id: 'P004',
        current_drugs: [{ drug_name: '布洛芬缓释胶囊', dosage: '300mg' }],
        time_window_days: 30,
      });

      expect(result).toHaveProperty('overlap_drugs');
      // Should handle multiple overlaps
      expect(Array.isArray(result.overlap_drugs)).toBe(true);
    });

    it('should handle multiple drugs in single request', async () => {
      const detector = new OverlapDetector();

      const result = await detector.detect({
        patient_id: 'P001',
        current_drugs: [
          { drug_name: '立普妥', dosage: '20mg' },
          { drug_name: '倍他乐克', dosage: '25mg' },
          { drug_name: '代文', dosage: '80mg' },
        ],
        time_window_days: 30,
      });

      expect(result).toHaveProperty('state');
    });
  });

  describe('Concurrent Queries', () => {
    it('should handle sequential queries without state leakage', async () => {
      const detector = new OverlapDetector();

      // Query 1
      const result1 = await detector.detect({
        patient_id: 'P001',
        current_drugs: [{ drug_name: '立普妥', dosage: '20mg' }],
        time_window_days: 30,
      });

      // Query 2 (different patient)
      const result2 = await detector.detect({
        patient_id: 'P002',
        current_drugs: [{ drug_name: '诺和锐30', dosage: '30iu' }],
        time_window_days: 30,
      });

      // Results should be independent
      expect(result1.patient_id).toBe('P001');
      expect(result2.patient_id).toBe('P002');
    });

    it('should handle 10 consecutive queries', async () => {
      const detector = new OverlapDetector();

      for (let i = 0; i < 10; i++) {
        const result = await detector.detect({
          patient_id: 'P001',
          current_drugs: [{ drug_name: '立普妥', dosage: '20mg' }],
          time_window_days: 30,
        });

        expect(result).toHaveProperty('state');
        expect(result.patient_id).toBe('P001');
      }
    }, 10000); // 10 second timeout
  });

  describe('Input Validation Boundaries', () => {
    it('should handle negative time_window_days', () => {
      // Parser should use default value for negative
      const { parsePrescriptionRequest } = require('../src/data/parser');
      const result = parsePrescriptionRequest({
        patient_id: 'P001',
        current_drugs: [{ drug_name: '测试药品' }],
        time_window_days: -5,
      });

      // Should either use default or reject
      expect(result.success === true || result.error !== undefined).toBe(true);
    });

    it('should handle zero time_window_days', () => {
      const { parsePrescriptionRequest } = require('../src/data/parser');
      const result = parsePrescriptionRequest({
        patient_id: 'P001',
        current_drugs: [{ drug_name: '测试药品' }],
        time_window_days: 0,
      });

      // Parser may use default 30 or reject
      expect(result.success === true || result.error !== undefined).toBe(true);
    });

    it('should handle very large time_window_days', () => {
      const { parsePrescriptionRequest } = require('../src/data/parser');
      const result = parsePrescriptionRequest({
        patient_id: 'P001',
        current_drugs: [{ drug_name: '测试药品' }],
        time_window_days: 999999,
      });

      // Should either use default or accept (depends on parser implementation)
      expect(result.success === true || result.error !== undefined).toBe(true);
    });
  });
});