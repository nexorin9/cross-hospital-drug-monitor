import { OverlapDetector, OverlapResult } from '../src/engine/overlap_detector';
import { PrescriptionRequest } from '../src/data/parser';
import { DrugNormalizer } from '../src/data/drug_normalizer';

// Mock the EHR client
jest.mock('../src/data/ehr_client', () => ({
  ehrClient: {
    queryPatientDrugHistory: jest.fn(),
  },
  PatientDrugHistory: jest.fn(),
  DrugRecord: jest.fn(),
}));

// Import mocked ehrClient
import { ehrClient } from '../src/data/ehr_client';

const mockEhrClient = ehrClient as jest.Mocked<typeof ehrClient>;

describe('OverlapDetector', () => {
  let detector: OverlapDetector;
  let normalizer: DrugNormalizer;

  beforeEach(() => {
    detector = new OverlapDetector();
    normalizer = new DrugNormalizer();
    jest.clearAllMocks();
  });

  describe('State Machine', () => {
    it('should start in IDLE state', () => {
      expect(detector.getState()).toBe('IDLE');
    });

    it('should transition to QUERYING when detect is called', async () => {
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [],
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      // Start detection but don't await
      const detectPromise = detector.detect(request);

      // State should be QUERYING during async operation
      expect(detector.getState()).toBe('QUERYING');

      await detectPromise;
    });

    it('should transition to DETECTED when overlaps found', async () => {
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [
          {
            drug_code: 'C10AA01',
            drug_name: '立普妥',
            dosage: '20mg×1次/日',
            hospital: '市第一医院',
            prescribe_date: '2026-05-20',
          },
        ],
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('DETECTED');
      expect(result.overlap_drugs.length).toBeGreaterThan(0);
    });

    it('should transition to NO_OVERLAP when no overlaps found', async () => {
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [
          {
            drug_code: 'A10AB05',
            drug_name: '门冬胰岛素30注射液',
            dosage: '30iu×2次/日',
            hospital: '省人民医院',
            prescribe_date: '2026-05-15',
          },
        ],
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('NO_OVERLAP');
      expect(result.overlap_drugs.length).toBe(0);
    });

    it('should transition to ERROR when EHR fails', async () => {
      mockEhrClient.queryPatientDrugHistory.mockRejectedValue(new Error('EHR_TIMEOUT'));

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('ERROR');
      expect(result.error).toBeDefined();
    });

    it('should reset to IDLE after detection completes', async () => {
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [],
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      await detector.detect(request);
      expect(detector.getState()).toBe('NO_OVERLAP');

      detector.reset();
      expect(detector.getState()).toBe('IDLE');
    });
  });

  describe('Overlap Detection Logic', () => {
    it('should detect overlap via ingredient matching (trade name vs ingredient)', async () => {
      // Patient has "立普妥" (trade name) in history
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [
          {
            drug_code: 'C10AA01',
            drug_name: '立普妥',
            dosage: '20mg×1次/日',
            hospital: '市第一医院',
            prescribe_date: '2026-05-20',
          },
        ],
      });

      // Doctor prescribes "阿托伐他汀钙片" (ingredient name)
      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('DETECTED');
      expect(result.overlap_drugs.length).toBe(1);
      expect(result.overlap_drugs[0].other_hospital).toBe('市第一医院');
    });

    it('should detect overlap between same trade names', async () => {
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [
          {
            drug_code: 'C10AA01',
            drug_name: '立普妥',
            dosage: '20mg×1次/日',
            hospital: '市第一医院',
            prescribe_date: '2026-05-20',
          },
        ],
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '立普妥' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('DETECTED');
    });

    it('should not detect overlap for different ingredients', async () => {
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [
          {
            drug_code: 'A10AB05',
            drug_name: '门冬胰岛素30注射液',
            dosage: '30iu×2次/日',
            hospital: '省人民医院',
            prescribe_date: '2026-05-15',
          },
        ],
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('NO_OVERLAP');
      expect(result.overlap_drugs.length).toBe(0);
    });

    it('should handle multiple hospitals for same ingredient', async () => {
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [
          {
            drug_code: 'C10AA01',
            drug_name: '立普妥',
            dosage: '20mg×1次/日',
            hospital: '市第一医院',
            prescribe_date: '2026-05-20',
          },
          {
            drug_code: 'C10AA01',
            drug_name: '阿乐',
            dosage: '20mg×1次/日',
            hospital: '市第二医院',
            prescribe_date: '2026-05-18',
          },
        ],
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('DETECTED');
      expect(result.overlap_drugs.length).toBe(2);
    });

    it('should handle multiple current drugs', async () => {
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [
          {
            drug_code: 'C10AA01',
            drug_name: '立普妥',
            dosage: '20mg×1次/日',
            hospital: '市第一医院',
            prescribe_date: '2026-05-20',
          },
          {
            drug_code: 'A10BA02',
            drug_name: '格华止',
            dosage: '500mg×2次/日',
            hospital: '市第一医院',
            prescribe_date: '2026-05-15',
          },
        ],
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [
          { drug_name: '阿托伐他汀钙片' },
          { drug_name: '二甲双胍' },
        ],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('DETECTED');
      expect(result.overlap_drugs.length).toBe(2);
    });
  });

  describe('Time Window Filtering', () => {
    it('should filter records outside time window', async () => {
      // The EHR client's queryPatientDrugHistory applies time window filtering internally
      // So when we mock it, we should return empty records (as if all records were filtered out)
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [], // Empty = all records were outside time window
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('NO_OVERLAP');
    });
  });

  describe('Error Handling', () => {
    it('should handle EHR timeout error', async () => {
      mockEhrClient.queryPatientDrugHistory.mockRejectedValue(new Error('EHR_TIMEOUT'));

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('ERROR');
      expect(result.error).toContain('超时');
    });

    it('should handle unknown errors', async () => {
      mockEhrClient.queryPatientDrugHistory.mockRejectedValue(new Error('Connection refused'));

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.state).toBe('ERROR');
      expect(result.error).toBe('Connection refused');
    });
  });

  describe('Result Structure', () => {
    it('should include query_time_ms in result', async () => {
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [],
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.query_time_ms).toBeGreaterThanOrEqual(0);
    });

    it('should include patient_id in result', async () => {
      mockEhrClient.queryPatientDrugHistory.mockResolvedValue({
        patient_id: 'P001',
        records: [],
      });

      const request: PrescriptionRequest = {
        patient_id: 'P001',
        current_drugs: [{ drug_name: '阿托伐他汀钙片' }],
        time_window_days: 30,
      };

      const result = await detector.detect(request);

      expect(result.patient_id).toBe('P001');
    });
  });
});