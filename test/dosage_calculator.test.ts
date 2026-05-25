import { DosageCalculator } from '../src/engine/dosage_calculator';

/** Extended drug record for overlap testing (from EHR client) */
interface DrugRecordEx {
  patient_id: string;
  drug_name: string;
  drug_code?: string;
  dosage?: string;
  hospital?: string;
  prescribe_date?: string;
  frequency?: string;
}

type DrugRecord = DrugRecordEx;

describe('DosageCalculator', () => {
  let calculator: DosageCalculator;

  beforeEach(() => {
    calculator = new DosageCalculator();
  });

  describe('parseDosage', () => {
    it('should parse simple mg dosage', () => {
      const result = calculator.parseDosage('20mg');
      expect(result).toEqual({ value: 20, unit: 'mg' });
    });

    it('should parse dosage with space', () => {
      const result = calculator.parseDosage('20 mg');
      expect(result).toEqual({ value: 20, unit: 'mg' });
    });

    it('should parse g unit', () => {
      const result = calculator.parseDosage('2g');
      expect(result).toEqual({ value: 2, unit: 'g' });
    });

    it('should parse ml unit', () => {
      const result = calculator.parseDosage('500ml');
      expect(result).toEqual({ value: 500, unit: 'ml' });
    });

    it('should parse dosage with frequency', () => {
      const result = calculator.parseDosage('20mg×2次/日');
      expect(result).toEqual({ value: 20, unit: 'mg' });
    });

    it('should handle empty string', () => {
      const result = calculator.parseDosage('');
      expect(result).toEqual({ value: 0, unit: 'mg' });
    });

    it('should default to mg for numbers only', () => {
      const result = calculator.parseDosage('100');
      expect(result).toEqual({ value: 100, unit: 'mg' });
    });
  });

  describe('sumDosages', () => {
    it('should sum same unit dosages', () => {
      const dosages = [
        { value: 20, unit: 'mg' },
        { value: 30, unit: 'mg' },
      ];
      const result = calculator.sumDosages(dosages);
      expect(result).toEqual({ value: 50, unit: 'mg' });
    });

    it('should return zero for empty array', () => {
      const result = calculator.sumDosages([]);
      expect(result).toEqual({ value: 0, unit: 'mg' });
    });

    it('should handle single dosage', () => {
      const dosages = [{ value: 25, unit: 'mg' }];
      const result = calculator.sumDosages(dosages);
      expect(result).toEqual({ value: 25, unit: 'mg' });
    });
  });

  describe('convertUnit', () => {
    it('should convert mg to g', () => {
      const result = calculator.convertUnit(1000, 'mg', 'g');
      expect(result).toBe(1);
    });

    it('should convert g to mg', () => {
      const result = calculator.convertUnit(2, 'g', 'mg');
      expect(result).toBe(2000);
    });

    it('should convert ml to l', () => {
      const result = calculator.convertUnit(1000, 'ml', 'l');
      expect(result).toBe(1);
    });

    it('should handle mcg to mg', () => {
      const result = calculator.convertUnit(1000, 'mcg', 'mg');
      expect(result).toBe(1);
    });
  });

  describe('calculateOverlap', () => {
    const mockTargetDrug: DrugRecord = {
      patient_id: 'P001',
      drug_name: '立普妥',
      drug_code: 'C10AA01',
      dosage: '20mg',
      hospital: '测试医院A',
      prescribe_date: '2025-05-20',
    };

    it('should return no overlap when records empty', () => {
      const result = calculator.calculateOverlap([], mockTargetDrug);
      expect(result.overlapRecords).toHaveLength(0);
      expect(result.totalDosage).toBe('0mg');
    });

    it('should identify overlap by same ingredient', () => {
      const records: DrugRecord[] = [
        {
          patient_id: 'P001',
          drug_name: '立普妥',
          drug_code: 'C10AA01',
          dosage: '20mg',
          hospital: '测试医院B',
          prescribe_date: '2025-05-15',
        },
      ];
      const result = calculator.calculateOverlap(records, mockTargetDrug);
      expect(result.overlapRecords).toHaveLength(1);
      expect(result.overlapRecords[0].hospital).toBe('测试医院B');
    });

    it('should not identify overlap for different drug', () => {
      const records: DrugRecord[] = [
        {
          patient_id: 'P001',
          drug_name: '拜阿司匹林',
          drug_code: 'N02BA01',
          dosage: '100mg',
          hospital: '测试医院B',
          prescribe_date: '2025-05-15',
        },
      ];
      const result = calculator.calculateOverlap(records, mockTargetDrug);
      expect(result.overlapRecords).toHaveLength(0);
    });

    it('should sum dosages correctly', () => {
      const records: DrugRecord[] = [
        {
          patient_id: 'P001',
          drug_name: '立普妥',
          drug_code: 'C10AA01',
          dosage: '20mg',
          hospital: '测试医院B',
          prescribe_date: '2025-05-15',
        },
        {
          patient_id: 'P001',
          drug_name: '阿托伐他汀钙片',
          drug_code: 'C10AA01',
          dosage: '20mg',
          hospital: '测试医院C',
          prescribe_date: '2025-05-10',
        },
      ];
      const result = calculator.calculateOverlap(records, mockTargetDrug);
      expect(result.overlapRecords).toHaveLength(2);
      expect(result.totalDosage).toBe('40mg');
    });
  });

  describe('formatDosage', () => {
    it('should format mg correctly', () => {
      const result = calculator.formatDosage({ value: 20, unit: 'mg' });
      expect(result).toBe('20mg');
    });

    it('should format g correctly', () => {
      const result = calculator.formatDosage({ value: 2, unit: 'g' });
      expect(result).toBe('2g');
    });

    it('should remove trailing zeros', () => {
      const result = calculator.formatDosage({ value: 1.5, unit: 'mg' });
      expect(result).toBe('1.5mg');
    });

    it('should format zero correctly', () => {
      const result = calculator.formatDosage({ value: 0, unit: 'mg' });
      expect(result).toBe('0mg');
    });
  });

  describe('applyFrequency', () => {
    it('should return single dosage when no frequency', () => {
      const dosage = { value: 20, unit: 'mg' };
      const result = calculator.applyFrequency(dosage);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(dosage);
    });

    it('should expand bid frequency', () => {
      const dosage = { value: 20, unit: 'mg' };
      const result = calculator.applyFrequency(dosage, 'bid');
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(dosage);
      expect(result[1]).toEqual(dosage);
    });

    it('should expand from Chinese frequency', () => {
      const dosage = { value: 20, unit: 'mg' };
      const result = calculator.applyFrequency(dosage, '每日2次');
      expect(result).toHaveLength(2);
    });

    it('should handle prn as single', () => {
      const dosage = { value: 20, unit: 'mg' };
      const result = calculator.applyFrequency(dosage, 'prn');
      expect(result).toHaveLength(1);
    });
  });
});