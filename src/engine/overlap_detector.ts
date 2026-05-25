import { EHR_TIMEOUT } from '../errors/index';
import { ehrClient, PatientDrugHistory } from '../data/ehr_client';
import { DrugNormalizer } from '../data/drug_normalizer';
import { PrescriptionRequest, OverlapDrug } from '../data/parser';

// Re-export types for use in other modules
export { PrescriptionRequest, OverlapDrug }

export type OverlapDetectorState =
  | 'IDLE'
  | 'QUERYING'
  | 'DETECTED'
  | 'NO_OVERLAP'
  | 'ERROR';

export interface OverlapResult {
  state: OverlapDetectorState;
  patient_id: string;
  overlap_drugs: OverlapDrug[];
  query_time_ms: number;
  error?: string;
}

interface StateMachineContext {
  currentState: OverlapDetectorState;
  patientId: string;
  startTime: number;
}

export class OverlapDetector {
  private normalizer: DrugNormalizer;
  private context: StateMachineContext;

  constructor(normalizer?: DrugNormalizer) {
    this.normalizer = normalizer || new DrugNormalizer();
    this.context = {
      currentState: 'IDLE',
      patientId: '',
      startTime: 0,
    };
  }

  /**
   * Main detection method - implements state machine for cross-hospital drug overlap detection
   */
  async detect(request: PrescriptionRequest): Promise<OverlapResult> {
    const startTime = Date.now();

    // IDLE → QUERYING
    this.context = {
      currentState: 'QUERYING',
      patientId: request.patient_id,
      startTime,
    };

    try {
      // Query EHR for patient drug history
      const history = await ehrClient.queryPatientDrugHistory(
        request.patient_id,
        request.time_window_days
      );

      // Detect overlaps based on ingredient matching
      const overlaps = this.detectOverlaps(request, history);

      // Update state based on result
      this.context.currentState = overlaps.length > 0 ? 'DETECTED' : 'NO_OVERLAP';

      return {
        state: this.context.currentState,
        patient_id: request.patient_id,
        overlap_drugs: overlaps,
        query_time_ms: Date.now() - startTime,
      };
    } catch (error) {
      this.context.currentState = 'ERROR';

      if (error instanceof Error && error.message === EHR_TIMEOUT) {
        return {
          state: 'ERROR',
          patient_id: request.patient_id,
          overlap_drugs: [],
          query_time_ms: Date.now() - startTime,
          error: 'EHR查询超时，请手动确认患者用药史',
        };
      }

      return {
        state: 'ERROR',
        patient_id: request.patient_id,
        overlap_drugs: [],
        query_time_ms: Date.now() - startTime,
        error: error instanceof Error ? error.message : '未知错误',
      };
    }
  }

  /**
   * Detect drug overlaps between current prescription and historical records
   */
  private detectOverlaps(
    request: PrescriptionRequest,
    history: PatientDrugHistory
  ): OverlapDrug[] {
    const overlaps: OverlapDrug[] = [];
    const seenIngredients = new Set<string>();

    for (const currentDrug of request.current_drugs) {
      const currentIngredient = this.normalizer.toIngredient(currentDrug.drug_name);

      // Skip if we've already processed this ingredient
      if (seenIngredients.has(currentIngredient)) {
        continue;
      }
      seenIngredients.add(currentIngredient);

      // Check against historical records
      for (const record of history.records) {
        if (this.normalizer.sameIngredient(currentDrug.drug_name, record.drug_name)) {
          // Found an overlap
          overlaps.push({
            drug_name: `${record.drug_name}（${currentDrug.drug_name}）`,
            other_hospital: record.hospital,
            last_prescribe_date: record.prescribe_date,
            total_dosage: record.dosage,
          });
          // Don't break - collect all hospitals for this ingredient
        }
      }
    }

    return overlaps;
  }

  /**
   * Get current state of the detector
   */
  getState(): OverlapDetectorState {
    return this.context.currentState;
  }

  /**
   * Reset detector to IDLE state
   */
  reset(): void {
    this.context.currentState = 'IDLE';
    this.context.patientId = '';
    this.context.startTime = 0;
  }
}

// Export singleton for convenience
export const overlapDetector = new OverlapDetector();