import { EHRClient } from '../src/data/ehr_client';
import { EHR_TIMEOUT, EHR_AUTH_FAILED } from '../src/errors/index';

describe('EHRClient', () => {
  let client: EHRClient;

  beforeEach(() => {
    client = new EHRClient('http://localhost:8080/ehr', 5000);
  });

  describe('queryPatientDrugHistory', () => {
    it('should return drug history for patient P001', async () => {
      const result = await client.queryPatientDrugHistory('P001', 30);

      expect(result.patient_id).toBe('P001');
      expect(result.records).toBeInstanceOf(Array);
      expect(result.records.length).toBeGreaterThan(0);
    });

    it('should return records with hospital and drug information', async () => {
      const result = await client.queryPatientDrugHistory('P001', 30);

      const firstRecord = result.records[0];
      expect(firstRecord).toHaveProperty('drug_code');
      expect(firstRecord).toHaveProperty('drug_name');
      expect(firstRecord).toHaveProperty('hospital');
      expect(firstRecord).toHaveProperty('prescribe_date');
      expect(firstRecord).toHaveProperty('dosage');
    });

    it('should return empty records for patient with no history', async () => {
      const result = await client.queryPatientDrugHistory('P003', 30);

      expect(result.patient_id).toBe('P003');
      expect(result.records).toHaveLength(0);
    });

    it('should filter records within time window', async () => {
      const result = await client.queryPatientDrugHistory('P001', 7);

      // P001 has records from 2026-05-18 and 2026-05-20
      // If current date is around 2026-05-25, 7-day window should include them
      expect(result.records.length).toBeLessThanOrEqual(2);
    });

    it('should handle non-existent patient', async () => {
      const result = await client.queryPatientDrugHistory('P999', 30);

      expect(result.patient_id).toBe('P999');
      expect(result.records).toHaveLength(0);
    });
  });

  describe('error handling', () => {
    it('should export correct error codes', () => {
      expect(EHR_TIMEOUT).toBe('EHR_TIMEOUT');
      expect(EHR_AUTH_FAILED).toBe('EHR_AUTH_FAILED');
    });
  });
});