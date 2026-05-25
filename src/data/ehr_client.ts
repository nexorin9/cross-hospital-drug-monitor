import { EHR_TIMEOUT, EHR_AUTH_FAILED } from '../errors/index';

// Types
export interface DrugRecord {
  drug_code: string;
  drug_name: string;
  dosage: string;
  hospital: string;
  prescribe_date: string;
}

export interface PatientDrugHistory {
  patient_id: string;
  records: DrugRecord[];
}

// Mock data for regional EHR - simulated cross-hospital drug records
const MOCK_PATIENT_DATA: Record<string, PatientDrugHistory> = {
  'P001': {
    patient_id: 'P001',
    records: [
      {
        drug_code: 'C10AA01',
        drug_name: '阿托伐他汀钙片',
        dosage: '20mg×1次/日',
        hospital: '市第一医院',
        prescribe_date: '2026-05-20',
      },
      {
        drug_code: 'C10AA01',
        drug_name: '立普妥',
        dosage: '20mg×1次/日',
        hospital: '市第二医院',
        prescribe_date: '2026-05-18',
      },
    ],
  },
  'P002': {
    patient_id: 'P002',
    records: [
      {
        drug_code: 'A10AB05',
        drug_name: '门冬胰岛素30注射液',
        dosage: '30iu×2次/日',
        hospital: '省人民医院',
        prescribe_date: '2026-05-15',
      },
    ],
  },
  'P003': {
    patient_id: 'P003',
    records: [],
  },
};

export class EHRClient {
  private baseUrl: string;
  private timeoutMs: number;

  constructor(baseUrl: string = 'http://localhost:8080/ehr', timeoutMs: number = 5000) {
    this.baseUrl = baseUrl;
    this.timeoutMs = timeoutMs;
  }

  /**
   * Query patient's cross-hospital drug history from regional EHR platform
   * @param patient_id - Patient identifier
   * @param time_window_days - Number of days to look back (default 30)
   * @returns Patient's drug history from multiple hospitals
   */
  async queryPatientDrugHistory(
    patient_id: string,
    time_window_days: number = 30
  ): Promise<PatientDrugHistory> {
    // Simulate network delay
    await this.simulateDelay(100, 300);

    // In mock mode, return mock data
    // In production, this would make actual HTTP request to regional EHR platform
    if (this.baseUrl.includes('localhost') || process.env.MOCK_EHR === 'true') {
      return this.getMockData(patient_id, time_window_days);
    }

    // Production path: make actual API call
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

      const response = await fetch(`${this.baseUrl}/patient/${patient_id}/drugs`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.EHR_API_TOKEN || ''}`,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error(EHR_AUTH_FAILED);
        }
        throw new Error(`EHR API error: ${response.status}`);
      }

      const data = await response.json() as PatientDrugHistory;
      return this.filterByTimeWindow(data, time_window_days);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(EHR_TIMEOUT);
      }
      throw error;
    }
  }

  private getMockData(patient_id: string, time_window_days: number): PatientDrugHistory {
    const mockData = MOCK_PATIENT_DATA[patient_id] || { patient_id, records: [] };
    return this.filterByTimeWindow(mockData, time_window_days);
  }

  private filterByTimeWindow(data: PatientDrugHistory, days: number): PatientDrugHistory {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    return {
      patient_id: data.patient_id,
      records: data.records.filter((record) => {
        const recordDate = new Date(record.prescribe_date);
        return recordDate >= cutoffDate;
      }),
    };
  }

  private simulateDelay(minMs: number, maxMs: number): Promise<void> {
    const delay = Math.random() * (maxMs - minMs) + minMs;
    return new Promise((resolve) => setTimeout(resolve, delay));
  }
}

// Export singleton for convenience
export const ehrClient = new EHRClient();