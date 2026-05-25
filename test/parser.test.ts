/**
 * Unit tests for parser.ts
 */

import { parsePrescriptionRequest, validateDrugRecord } from '../src/data/parser';

describe('parsePrescriptionRequest', () => {
  // Valid inputs
  it('should parse a valid prescription request', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: [{ drug_name: '立普妥', dosage: '20mg' }],
      time_window_days: 30,
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      patient_id: 'P12345',
      current_drugs: [{ drug_name: '立普妥', dosage: '20mg' }],
      time_window_days: 30,
    });
  });

  it('should use default time_window_days when not provided', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: [{ drug_name: '立普妥' }],
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(true);
    expect(result.data?.time_window_days).toBe(30);
  });

  it('should trim whitespace from patient_id', () => {
    const input = {
      patient_id: '  P12345  ',
      current_drugs: [{ drug_name: '立普妥' }],
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(true);
    expect(result.data?.patient_id).toBe('P12345');
  });

  // Invalid patient_id
  it('should reject missing patient_id', () => {
    const input = {
      patient_id: undefined,
      current_drugs: [{ drug_name: '立普妥' }],
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toBe('patient_id 必须是字符串');
    expect(result.field).toBe('patient_id');
  });

  it('should reject empty patient_id', () => {
    const input = {
      patient_id: '',
      current_drugs: [{ drug_name: '立普妥' }],
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toBe('patient_id 不能为空字符串');
  });

  it('should reject non-string patient_id', () => {
    const input = {
      patient_id: 12345,
      current_drugs: [{ drug_name: '立普妥' }],
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toBe('patient_id 必须是字符串');
  });

  // Invalid current_drugs
  it('should reject missing current_drugs', () => {
    const input = {
      patient_id: 'P12345',
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toBe('current_drugs 不能为空');
  });

  it('should reject non-array current_drugs', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: 'not an array',
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toBe('current_drugs 必须是数组');
  });

  it('should reject empty current_drugs array', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: [],
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toBe('current_drugs 数组不能为空');
  });

  // Invalid drug in current_drugs
  it('should reject non-object drug in current_drugs', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: ['not an object'],
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toContain('current_drugs[0] 必须是对象');
  });

  it('should reject drug without drug_name', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: [{ dosage: '20mg' }],
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toContain('drug_name 不能为空');
  });

  it('should reject non-string drug_name', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: [{ drug_name: 123 }],
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toContain('drug_name 必须是字符串');
  });

  // Invalid time_window_days
  it('should reject non-number time_window_days', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: [{ drug_name: '立普妥' }],
      time_window_days: '30',
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toBe('time_window_days 必须是数字');
  });

  it('should reject non-integer time_window_days', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: [{ drug_name: '立普妥' }],
      time_window_days: 30.5,
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toBe('time_window_days 必须是正整数');
  });

  it('should reject zero time_window_days', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: [{ drug_name: '立普妥' }],
      time_window_days: 0,
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toBe('time_window_days 必须是正整数');
  });

  it('should reject negative time_window_days', () => {
    const input = {
      patient_id: 'P12345',
      current_drugs: [{ drug_name: '立普妥' }],
      time_window_days: -5,
    };
    const result = parsePrescriptionRequest(input);
    expect(result.success).toBe(false);
    expect(result.error).toBe('time_window_days 必须是正整数');
  });

  // Null/undefined input
  it('should reject null input', () => {
    const result = parsePrescriptionRequest(null);
    expect(result.success).toBe(false);
    expect(result.error).toBe('输入必须是对象');
  });

  it('should reject undefined input', () => {
    const result = parsePrescriptionRequest(undefined);
    expect(result.success).toBe(false);
    expect(result.error).toBe('输入必须是对象');
  });
});

describe('validateDrugRecord', () => {
  it('should validate a valid drug record', () => {
    const drug = { drug_code: 'C10AA05', drug_name: '立普妥', dosage: '20mg' };
    const result = validateDrugRecord(drug);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      drug_code: 'C10AA05',
      drug_name: '立普妥',
      dosage: '20mg',
    });
  });

  it('should validate a minimal drug record', () => {
    const drug = { drug_name: '立普妥' };
    const result = validateDrugRecord(drug);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      drug_code: undefined,
      drug_name: '立普妥',
      dosage: undefined,
    });
  });

  it('should reject non-object drug', () => {
    const result = validateDrugRecord('not an object');
    expect(result.success).toBe(false);
    expect(result.error).toBe('药品记录必须是对象');
  });

  it('should reject missing drug_name', () => {
    const drug = { dosage: '20mg' };
    const result = validateDrugRecord(drug);
    expect(result.success).toBe(false);
    expect(result.error).toBe('drug_name 不能为空');
  });
});