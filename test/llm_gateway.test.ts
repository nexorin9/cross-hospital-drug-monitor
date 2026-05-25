import { LLMGateway, llmGateway } from '../src/engine/llm_gateway';
import { OverlapResult } from '../src/engine/overlap_detector';

describe('LLMGateway', () => {
  let gateway: LLMGateway;

  beforeEach(() => {
    gateway = new LLMGateway(true); // Always use mock mode in tests
  });

  describe('generateSuggestion', () => {
    it('should return no overlap message when state is NO_OVERLAP', async () => {
      const result: OverlapResult = {
        state: 'NO_OVERLAP',
        patient_id: 'P001',
        overlap_drugs: [],
        query_time_ms: 150,
      };

      const suggestion = await gateway.generateSuggestion(result);
      expect(suggestion).toContain('未发现');
      expect(suggestion).toContain('正常开具处方');
    });

    it('should return error message when state is ERROR', async () => {
      const result: OverlapResult = {
        state: 'ERROR',
        patient_id: 'P001',
        overlap_drugs: [],
        query_time_ms: 150,
        error: 'EHR查询超时',
      };

      const suggestion = await gateway.generateSuggestion(result);
      expect(suggestion).toContain('查询异常');
      expect(suggestion).toContain('谨慎开方');
    });

    it('should return overlap suggestion with drug list for DETECTED state', async () => {
      const result: OverlapResult = {
        state: 'DETECTED',
        patient_id: 'P001',
        overlap_drugs: [
          {
            drug_name: '阿托伐他汀钙片',
            other_hospital: '北京协和医院',
            last_prescribe_date: '2025-05-20',
            total_dosage: '20mg',
          },
          {
            drug_name: '立普妥',
            other_hospital: '北京大学第一医院',
            last_prescribe_date: '2025-05-18',
            total_dosage: '20mg',
          },
        ],
        query_time_ms: 150,
      };

      const suggestion = await gateway.generateSuggestion(result);
      expect(suggestion).toContain('其他医院');
      expect(suggestion).toContain('阿托伐他汀钙片');
      expect(suggestion).toContain('北京协和医院');
      expect(suggestion).toContain('建议与患者确认');
    });

    it('should indicate more overlaps when > 3 drugs', async () => {
      const result: OverlapResult = {
        state: 'DETECTED',
        patient_id: 'P001',
        overlap_drugs: [
          { drug_name: '阿托伐他汀钙片', other_hospital: '医院A', last_prescribe_date: '2025-05-20', total_dosage: '20mg' },
          { drug_name: '立普妥', other_hospital: '医院B', last_prescribe_date: '2025-05-18', total_dosage: '20mg' },
          { drug_name: '美托洛尔', other_hospital: '医院C', last_prescribe_date: '2025-05-15', total_dosage: '25mg' },
          { drug_name: '倍他乐克', other_hospital: '医院D', last_prescribe_date: '2025-05-10', total_dosage: '25mg' },
        ],
        query_time_ms: 150,
      };

      const suggestion = await gateway.generateSuggestion(result);
      expect(suggestion).toContain('4种药品');
    });

    it('should return error suggestion with specific error message', async () => {
      const result: OverlapResult = {
        state: 'ERROR',
        patient_id: 'P001',
        overlap_drugs: [],
        query_time_ms: 150,
        error: 'EHR_TIMEOUT',
      };

      const suggestion = await gateway.generateSuggestion(result);
      expect(suggestion).toContain('EHR_TIMEOUT');
    });
  });

  describe('isMockMode', () => {
    it('should return true when constructed with mockMode=true', () => {
      const mockGateway = new LLMGateway(true);
      expect(mockGateway.isMockMode()).toBe(true);
    });

    it('should return false when constructed with mockMode=false', () => {
      const realGateway = new LLMGateway(false);
      expect(realGateway.isMockMode()).toBe(false);
    });
  });

  describe('singleton export', () => {
    it('should export a usable singleton instance', async () => {
      const suggestion = await llmGateway.generateSuggestion({
        state: 'NO_OVERLAP',
        patient_id: 'TEST001',
        overlap_drugs: [],
        query_time_ms: 100,
      });
      expect(suggestion).toBeTruthy();
    });
  });
});