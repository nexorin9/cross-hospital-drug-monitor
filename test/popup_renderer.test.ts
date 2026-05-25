import { PopupRenderer } from '../src/output/popup_renderer';
import { OverlapResult } from '../src/engine/overlap_detector';

describe('PopupRenderer', () => {
  let renderer: PopupRenderer;

  beforeEach(() => {
    renderer = new PopupRenderer({ maxVisibleItems: 3, useColors: false });
  });

  describe('renderOverlap', () => {
    it('should render overlap result with drugs', () => {
      const result: OverlapResult = {
        state: 'DETECTED',
        patient_id: 'P12345',
        overlap_drugs: [
          {
            drug_name: '立普妥',
            other_hospital: '市第一医院',
            last_prescribe_date: '2026-05-20',
            total_dosage: '20mg×1次/日',
          },
        ],
        query_time_ms: 150,
      };

      const output = renderer.renderOverlap(result);

      expect(output).toContain('跨院药品重叠检测结果');
      expect(output).toContain('P12345');
      expect(output).toContain('150ms');
      expect(output).toContain('立普妥');
      expect(output).toContain('市第一医院');
    });

    it('should render "no overlap" when overlap_drugs is empty', () => {
      const result: OverlapResult = {
        state: 'NO_OVERLAP',
        patient_id: 'P12345',
        overlap_drugs: [],
        query_time_ms: 100,
      };

      const output = renderer.renderOverlap(result);

      expect(output).toContain('未检测到跨院同类药品重叠记录');
      expect(output).toContain('处方审核通过');
    });

    it('should show "more" indicator when drugs exceed maxVisibleItems', () => {
      const result: OverlapResult = {
        state: 'DETECTED',
        patient_id: 'P12345',
        overlap_drugs: [
          { drug_name: '立普妥', other_hospital: '市第一医院', last_prescribe_date: '2026-05-20', total_dosage: '20mg' },
          { drug_name: '立普妥', other_hospital: '市第二医院', last_prescribe_date: '2026-05-19', total_dosage: '20mg' },
          { drug_name: '立普妥', other_hospital: '市第三医院', last_prescribe_date: '2026-05-18', total_dosage: '20mg' },
          { drug_name: '立普妥', other_hospital: '市第四医院', last_prescribe_date: '2026-05-17', total_dosage: '20mg' },
        ],
        query_time_ms: 150,
      };

      const output = renderer.renderOverlap(result);

      expect(output).toContain('还有 1 条重叠记录未显示');
    });
  });

  describe('renderNoOverlap', () => {
    it('should render no overlap message', () => {
      const output = renderer.renderNoOverlap('P99999');

      expect(output).toContain('跨院药品重叠检测');
      expect(output).toContain('P99999');
      expect(output).toContain('未检测到跨院同类药品重叠记录');
    });
  });

  describe('renderError', () => {
    it('should render error message from Error object', () => {
      const error = new Error('EHR连接失败');
      const output = renderer.renderError(error);

      expect(output).toContain('检测失败');
      expect(output).toContain('EHR连接失败');
    });

    it('should render error message from string', () => {
      const output = renderer.renderError('网络超时');

      expect(output).toContain('检测失败');
      expect(output).toContain('网络超时');
    });
  });

  describe('renderTimeout', () => {
    it('should render timeout warning', () => {
      const output = renderer.renderTimeout('P12345');

      expect(output).toContain('EHR查询超时');
      expect(output).toContain('P12345');
    });
  });

  describe('renderDecisionPrompt', () => {
    it('should render decision prompt with patient ID', () => {
      const output = renderer.renderDecisionPrompt('P12345');

      expect(output).toContain('医生决策');
      expect(output).toContain('P12345');
      expect(output).toContain('修改处方');
      expect(output).toContain('坚持原处方');
    });
  });

  describe('color handling', () => {
    it('should disable colors when useColors is false', () => {
      const rendererNoColors = new PopupRenderer({ useColors: false });
      const result: OverlapResult = {
        state: 'DETECTED',
        patient_id: 'P12345',
        overlap_drugs: [
          { drug_name: '立普妥', other_hospital: '市第一医院', last_prescribe_date: '2026-05-20', total_dosage: '20mg' },
        ],
        query_time_ms: 150,
      };

      const output = rendererNoColors.renderOverlap(result);

      // ANSI color codes should not be present when useColors is false
      expect(output).not.toContain('\x1B[');
    });
  });

  describe('edge cases', () => {
    it('should handle empty patient_id', () => {
      const result: OverlapResult = {
        state: 'DETECTED',
        patient_id: '',
        overlap_drugs: [
          { drug_name: '立普妥', other_hospital: '市第一医院', last_prescribe_date: '2026-05-20', total_dosage: '20mg' },
        ],
        query_time_ms: 150,
      };

      const output = renderer.renderOverlap(result);

      expect(output).toContain('患者ID:');
    });

    it('should handle zero query_time_ms', () => {
      const result: OverlapResult = {
        state: 'DETECTED',
        patient_id: 'P12345',
        overlap_drugs: [
          { drug_name: '立普妥', other_hospital: '市第一医院', last_prescribe_date: '2026-05-20', total_dosage: '20mg' },
        ],
        query_time_ms: 0,
      };

      const output = renderer.renderOverlap(result);

      expect(output).toContain('查询耗时: 0ms');
    });
  });
});