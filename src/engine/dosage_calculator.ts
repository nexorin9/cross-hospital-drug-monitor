import { DrugNormalizer } from '../data/drug_normalizer';

/** Drug record from EHR client (extended fields) */
export interface DrugRecordEx {
  patient_id?: string;
  drug_name: string;
  drug_code?: string;
  dosage?: string;
  hospital?: string;
  prescribe_date?: string;
  frequency?: string;
}

/** Overlap summary result */
export interface OverlapSummary {
  targetDrug: DrugRecordEx;
  overlapRecords: DrugRecordEx[];
  totalDosage: string;
  summary: string;
}

/** 剂量结构：数值 + 单位 */
export interface Dosage {
  value: number;
  unit: string;
}

/** 剂量单位换算表（g 标准） */
const UNIT_CONVERSIONS: Record<string, number> = {
  g: 1,
  mg: 0.001,
  kg: 1000,
  ml: 1,      // 近似，体积单位
  l: 1000,
  mcg: 0.000001,
  ug: 0.000001,
};

/** 频率辅助解析（用于从频次字符串提取倍数） */
const FREQUENCY_PATTERNS: Record<string, number> = {
  'qd': 1,    // 每日1次
  'bid': 2,   // 每日2次
  'tid': 3,   // 每日3次
  'qid': 4,   // 每日4次
  'qn': 1,    // 每晚1次
  'q12h': 2,  // 每12小时1次
  'q8h': 3,   // 每8小时1次
  'q6h': 4,   // 每6小时1次
  'q4h': 6,   // 每4小时1次
  'prn': 1,   //必要时，保守估计1次
};

export class DosageCalculator {
  private normalizer: DrugNormalizer;

  constructor(normalizer?: DrugNormalizer) {
    this.normalizer = normalizer || new DrugNormalizer();
  }

  /**
   * 解析剂量字符串为 Dosage 结构
   * 支持格式：「20mg」「20 mg」「20mg×2次/日」「2次/日，每次20mg」
   */
  parseDosage(dosageStr: string): Dosage {
    if (!dosageStr || typeof dosageStr !== 'string') {
      return { value: 0, unit: 'mg' };
    }

    const trimmed = dosageStr.trim();

    // 提取数值和单位
    const match = trimmed.match(/^([\d.]+)\s*(mg|g|ml|mcg|ug|kg|l)\b/i);
    if (match) {
      const value = parseFloat(match[1]);
      const unit = match[2].toLowerCase();
      return { value, unit };
    }

    // 尝试提取「数值+单位」模式但无单位时，默认 mg
    const numMatch = trimmed.match(/^([\d.]+)/);
    if (numMatch) {
      return { value: parseFloat(numMatch[1]), unit: 'mg' };
    }

    return { value: 0, unit: 'mg' };
  }

  /**
   * 同单位剂量求和
   * 注意：只合并相同单位的剂量
   */
  sumDosages(dosages: Dosage[]): Dosage {
    if (!dosages || dosages.length === 0) {
      return { value: 0, unit: 'mg' };
    }

    // 使用第一个剂量单位作为结果单位
    const resultUnit = dosages[0].unit;
    let total = 0;

    for (const d of dosages) {
      // 转换为统一单位后求和
      const converted = this.convertUnit(d.value, d.unit, resultUnit);
      total += converted;
    }

    return { value: Math.round(total * 1000) / 1000, unit: resultUnit };
  }

  /**
   * 剂量单位转换
   * @param value 数值
   * @param fromUnit 源单位
   * @param toUnit 目标单位
   */
  convertUnit(value: number, fromUnit: string, toUnit: string): number {
    const fromNorm = this.normalizeUnit(fromUnit);
    const toNorm = this.normalizeUnit(toUnit);

    const fromFactor = UNIT_CONVERSIONS[fromNorm] ?? 1;
    const toFactor = UNIT_CONVERSIONS[toNorm] ?? 1;

    // 转换为 g 标准，再转换为目标单位
    const valueInG = value * fromFactor;
    return valueInG / toFactor;
  }

  /**
   * 标准化单位字符串
   */
  private normalizeUnit(unit: string): string {
    const u = unit.toLowerCase().trim();
    if (u === '微克' || u === 'mcg' || u === 'ug') return 'mcg';
    if (u === '毫克' || u === 'mg') return 'mg';
    if (u === '克' || u === 'g') return 'g';
    if (u === '千克' || u === 'kg') return 'kg';
    if (u === '毫升' || u === 'ml') return 'ml';
    if (u === '升' || u === 'l') return 'l';
    return 'mg'; // 默认毫克
  }

  /**
   * 计算时间窗口内同一成分药品的累积剂量
   */
  calculateOverlap(records: DrugRecordEx[], targetDrug: DrugRecordEx): OverlapSummary {
    if (!records || records.length === 0) {
      return {
        targetDrug,
        overlapRecords: [],
        totalDosage: '0mg',
        summary: '无重叠记录',
      };
    }

    // 找出与目标药品成分相同的记录
    const overlapRecords = records.filter((record) => {
      return this.normalizer.sameIngredient(record.drug_name, targetDrug.drug_name);
    });

    if (overlapRecords.length === 0) {
      return {
        targetDrug,
        overlapRecords: [],
        totalDosage: '0mg',
        summary: '无重叠',
      };
    }

    // 解析并汇总所有剂量
    const allDosages: Dosage[] = [];
    for (const record of overlapRecords) {
      const dosage = this.parseDosage(record.dosage || '0mg');
      // 尝试考虑频次
      const withFrequency = this.applyFrequency(dosage, record.frequency);
      allDosages.push(...withFrequency);
    }

    const sum = this.sumDosages(allDosages);
    const totalDosageStr = this.formatDosage(sum);

    // 生成摘要
    const hospitalNames = [...new Set(overlapRecords.map((r) => r.hospital || '其他医院'))];
    const summary = `${overlapRecords.length}条重叠记录（涉及${hospitalNames.join('、')}），累计剂量${totalDosageStr}`;

    return {
      targetDrug,
      overlapRecords,
      totalDosage: totalDosageStr,
      summary,
    };
  }

  /**
   * 根据频次字符串调整剂量
   * @param dosage 基础剂量
   * @param frequency 频次字符串（如 "bid"、"tid"、"每日2次"）
   * @returns 考虑频次后的剂量数组
   */
  applyFrequency(dosage: Dosage, frequency?: string): Dosage[] {
    if (!frequency) {
      return [dosage];
    }

    const freqLower = frequency.toLowerCase();
    let multiplier = 1;

    // 尝试匹配频次模式
    for (const [pattern, times] of Object.entries(FREQUENCY_PATTERNS)) {
      if (freqLower.includes(pattern)) {
        multiplier = times;
        break;
      }
    }

    // 尝试从字符串中提取数字频率
    const numFreqMatch = freqLower.match(/(\d+)\s*(?:次|times)/);
    if (numFreqMatch) {
      multiplier = parseInt(numFreqMatch[1], 10);
    }

    if (multiplier <= 1) {
      return [dosage];
    }

    // 返回多个剂量（代表多次）
    return Array(multiplier).fill(dosage);
  }

  /**
   * 格式化剂量输出
   * 如：{value: 40, unit: 'mg'} -> "40mg"
   */
  formatDosage(dosage: Dosage): string {
    if (dosage.value === 0) {
      return `0${dosage.unit}`;
    }
    // 避免过多小数位
    const valueStr = Number.isInteger(dosage.value)
      ? dosage.value.toString()
      : dosage.value.toFixed(2).replace(/\.?0+$/, '');
    return `${valueStr}${dosage.unit}`;
  }

  /**
   * 生成累计剂量的详细说明字符串
   * 如：「阿托伐他汀钙片20mg × 2次/日，累计40mg」
   */
  formatOverlapDetail(summary: OverlapSummary): string {
    const parts: string[] = [];

    for (const record of summary.overlapRecords) {
      const dosage = this.parseDosage(record.dosage || '0mg');
      const dosageStr = this.formatDosage(dosage);
      const freqStr = record.frequency ? `（${record.frequency}）` : '';
      parts.push(`${record.drug_name}${dosageStr}${freqStr}`);
    }

    return parts.length > 0
      ? `${summary.overlapRecords.length}条重叠：${parts.join('、')}；累计${summary.totalDosage}`
      : '无重叠记录';
  }
}