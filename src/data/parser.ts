/**
 * Input parsing and validation for prescription requests
 */

export interface DrugRecord {
  drug_code?: string;
  drug_name: string;
  dosage?: string;
}

export interface PrescriptionRequest {
  patient_id: string;
  current_drugs: DrugRecord[];
  time_window_days: number;
}

export interface OverlapDrug {
  drug_name: string;
  other_hospital: string;
  last_prescribe_date: string;
  total_dosage: string;
}

export interface ParsedResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  field?: string;
}

/**
 * Parse and validate a prescription request
 */
export function parsePrescriptionRequest(input: unknown): ParsedResult<PrescriptionRequest> {
  // Check if input is an object
  if (input === null || typeof input !== 'object') {
    return {
      success: false,
      error: '输入必须是对象',
      field: 'input',
    };
  }

  const obj = input as Record<string, unknown>;

  // Validate patient_id
  if (typeof obj.patient_id !== 'string') {
    return {
      success: false,
      error: 'patient_id 必须是字符串',
      field: 'patient_id',
    };
  }

  if (obj.patient_id.trim() === '') {
    return {
      success: false,
      error: 'patient_id 不能为空字符串',
      field: 'patient_id',
    };
  }

  // Validate current_drugs
  if (!obj.current_drugs) {
    return {
      success: false,
      error: 'current_drugs 不能为空',
      field: 'current_drugs',
    };
  }

  if (!Array.isArray(obj.current_drugs)) {
    return {
      success: false,
      error: 'current_drugs 必须是数组',
      field: 'current_drugs',
    };
  }

  if (obj.current_drugs.length === 0) {
    return {
      success: false,
      error: 'current_drugs 数组不能为空',
      field: 'current_drugs',
    };
  }

  // Validate each drug in current_drugs
  for (let i = 0; i < obj.current_drugs.length; i++) {
    const drug = obj.current_drugs[i];
    if (typeof drug !== 'object' || drug === null) {
      return {
        success: false,
        error: `current_drugs[${i}] 必须是对象`,
        field: `current_drugs[${i}]`,
      };
    }
    const drugObj = drug as Record<string, unknown>;
    if (!drugObj.drug_name) {
      return {
        success: false,
        error: `current_drugs[${i}].drug_name 不能为空`,
        field: `current_drugs[${i}].drug_name`,
      };
    }
    if (typeof drugObj.drug_name !== 'string') {
      return {
        success: false,
        error: `current_drugs[${i}].drug_name 必须是字符串`,
        field: `current_drugs[${i}].drug_name`,
      };
    }
  }

  // Validate time_window_days (optional, default 30)
  let time_window_days = 30;
  if (obj.time_window_days !== undefined) {
    if (typeof obj.time_window_days !== 'number') {
      return {
        success: false,
        error: 'time_window_days 必须是数字',
        field: 'time_window_days',
      };
    }
    if (!Number.isInteger(obj.time_window_days) || obj.time_window_days <= 0) {
      return {
        success: false,
        error: 'time_window_days 必须是正整数',
        field: 'time_window_days',
      };
    }
    time_window_days = obj.time_window_days;
  }

  // Build validated result
  const result: PrescriptionRequest = {
    patient_id: (obj.patient_id as string).trim(),
    current_drugs: obj.current_drugs as DrugRecord[],
    time_window_days,
  };

  return {
    success: true,
    data: result,
  };
}

/**
 * Validate a drug record
 */
export function validateDrugRecord(drug: unknown): ParsedResult<DrugRecord> {
  if (typeof drug !== 'object' || drug === null) {
    return {
      success: false,
      error: '药品记录必须是对象',
    };
  }

  const drugObj = drug as Record<string, unknown>;

  if (!drugObj.drug_name) {
    return {
      success: false,
      error: 'drug_name 不能为空',
      field: 'drug_name',
    };
  }

  if (typeof drugObj.drug_name !== 'string') {
    return {
      success: false,
      error: 'drug_name 必须是字符串',
      field: 'drug_name',
    };
  }

  return {
    success: true,
    data: {
      drug_code: drugObj.drug_code as string | undefined,
      drug_name: drugObj.drug_name as string,
      dosage: drugObj.dosage as string | undefined,
    },
  };
}