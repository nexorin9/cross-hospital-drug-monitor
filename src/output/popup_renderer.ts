import chalk from 'chalk';
import { OverlapResult } from '../engine/overlap_detector';

/**
 * CLI/TUI Popup Renderer for cross-hospital drug overlap detection results
 * Renders human-readable messages for doctors at the prescription station
 */

export class PopupRenderer {
  private maxVisibleItems: number;
  private useColors: boolean;

  constructor(options?: { maxVisibleItems?: number; useColors?: boolean }) {
    this.maxVisibleItems = options?.maxVisibleItems ?? 3;
    this.useColors = options?.useColors ?? true;
  }

  /**
   * Render overlap detection result as a formatted string for CLI display
   */
  renderOverlap(result: OverlapResult): string {
    if (result.overlap_drugs.length === 0) {
      return this.renderNoOverlap(result.patient_id);
    }

    const lines: string[] = [];

    // Header
    lines.push(this.header('跨院药品重叠检测结果'));
    lines.push('');
    lines.push(`患者ID: ${this.highlight(result.patient_id)}`);
    lines.push(`查询耗时: ${result.query_time_ms}ms`);
    lines.push('');

    // Overlap details
    lines.push(this.subHeader('重叠药品明细'));

    const visibleDrugs = result.overlap_drugs.slice(0, this.maxVisibleItems);
    for (const drug of visibleDrugs) {
      lines.push(this.formatDrug(drug));
    }

    if (result.overlap_drugs.length > this.maxVisibleItems) {
      lines.push(this.moreIndicator(result.overlap_drugs.length - this.maxVisibleItems));
    }

    lines.push('');
    lines.push(this.tip('请与患者确认后调整处方，或注明坚持原因'));

    return lines.join('\n');
  }

  /**
   * Render message when no overlap is detected
   */
  renderNoOverlap(patientId: string): string {
    const lines: string[] = [];
    lines.push(this.header('跨院药品重叠检测'));
    lines.push('');
    lines.push(`患者ID: ${this.highlight(patientId)}`);
    lines.push('');
    lines.push(this.success('未检测到跨院同类药品重叠记录'));
    lines.push('');
    lines.push(this.tip('处方审核通过'));

    return lines.join('\n');
  }

  /**
   * Render error message
   */
  renderError(error: Error | string): string {
    const message = typeof error === 'string' ? error : error.message;
    const lines: string[] = [];
    lines.push(this.header('跨院药品重叠检测'));
    lines.push('');
    lines.push(this.error(`检测失败: ${message}`));
    lines.push('');
    lines.push(this.tip('请稍后重试或手动确认患者用药史'));

    return lines.join('\n');
  }

  /**
   * Render warning for timeout scenario
   */
  renderTimeout(patientId: string): string {
    const lines: string[] = [];
    lines.push(this.header('跨院药品重叠检测'));
    lines.push('');
    lines.push(`患者ID: ${this.highlight(patientId)}`);
    lines.push('');
    lines.push(this.warn('EHR查询超时，可手动确认患者用药史'));
    lines.push('');
    lines.push(this.tip('建议与患者确认后决定是否调整处方'));

    return lines.join('\n');
  }

  /**
   * Render interactive prompt for doctor decision
   */
  renderDecisionPrompt(patientId: string): string {
    const lines: string[] = [];
    lines.push(this.header('医生决策'));
    lines.push('');
    lines.push(`患者ID: ${this.highlight(patientId)}`);
    lines.push('');
    lines.push('请选择:');
    lines.push('  1. 修改处方（调整药品）');
    lines.push('  2. 坚持原处方（注明原因）');
    lines.push('');
    lines.push(this.tip('输入对应数字或直接回车选择默认选项'));

    return lines.join('\n');
  }

  // --- Private formatting helpers ---

  private header(text: string): string {
    return this.useColors
      ? chalk.bold.cyan(`\n═══ ${text} ═══\n`)
      : `\n=== ${text} ===\n`;
  }

  private subHeader(text: string): string {
    return this.useColors
      ? chalk.bold.yellow(text)
      : text;
  }

  private highlight(text: string): string {
    return this.useColors
      ? chalk.green(text)
      : text;
  }

  private success(text: string): string {
    return this.useColors
      ? chalk.green(text)
      : text;
  }

  private error(text: string): string {
    return this.useColors
      ? chalk.red(text)
      : text;
  }

  private warn(text: string): string {
    return this.useColors
      ? chalk.yellow(text)
      : text;
  }

  private tip(text: string): string {
    return this.useColors
      ? chalk.gray(`💡 ${text}`)
      : `[提示] ${text}`;
  }

  private formatDrug(drug: { drug_name: string; other_hospital: string; last_prescribe_date: string; total_dosage: string }): string {
    const parts = [
      `• ${this.highlight(drug.drug_name)}`,
      `(就诊医院: ${drug.other_hospital}`,
      `最近处方: ${drug.last_prescribe_date}`,
      `剂量: ${drug.total_dosage})`,
    ].join(' | ');

    return this.useColors ? parts : parts.replace(/\x1B\[[0-9;]*m/g, '');
  }

  private moreIndicator(count: number): string {
    const text = `... 还有 ${count} 条重叠记录未显示`;
    return this.useColors
      ? chalk.gray(text)
      : text;
  }
}

// Export singleton for convenience
export const popupRenderer = new PopupRenderer();