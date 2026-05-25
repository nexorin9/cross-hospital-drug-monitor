// Built-in mapping table: trade name → ingredient name
const BUILTIN_MAPPING: Record<string, string> = {
  '立普妥': '阿托伐他汀钙片',
  '阿乐': '阿托伐他汀钙片',
  '可特': '阿托伐他汀钙片',
  '美降之': '洛伐他汀',
  '罗苏伐他汀': '瑞舒伐他汀钙片',
  '可特洛尔': '可特',
  '蒙诺': '福辛普利钠',
  '雅施达': '培哚普利',
  '洛汀': '贝那普利',
  '美卡素': '替米沙坦',
  '代文': '缬沙坦',
  '厄贝沙坦': '厄贝沙坦片',
  '格华止': '二甲双胍',
  '拜糖平': '阿卡波糖',
  '达美康': '格列齐特',
  '亚莫利': '格列美脲',
  '欣百达': '度洛西汀',
  '赛乐特': '帕罗西汀',
  '左洛复': '舍曲林',
  '百优解': '氟西汀',
};

// ATC code mapping (simplified for common drugs)
export interface NormalizedDrug {
  drug_code: string;
  drug_name: string;
  ingredient: string;
  atc_code: string;
  dosage: string;
}
const ATC_MAPPING: Record<string, string> = {
  '阿托伐他汀钙片': 'C10AA05',
  '瑞舒伐他汀钙片': 'C10BB02',
  '洛伐他汀': 'C10AA01',
  '福辛普利钠': 'C09AA09',
  '培哚普利': 'C09AA04',
  '贝那普利': 'C09AA07',
  '替米沙坦': 'C09CA03',
  '缬沙坦': 'C09CA03',
  '厄贝沙坦片': 'C09CA04',
  '二甲双胍': 'A10BA02',
  '阿卡波糖': 'A10BF01',
  '格列齐特': 'A10BB09',
  '格列美脲': 'A10BB12',
  '度洛西汀': 'N06AX21',
  '帕罗西汀': 'N06AB05',
  '舍曲林': 'N06AB06',
  '氟西汀': 'N06AB03',
};

export class DrugNormalizer {
  private synonymMap: Map<string, string>;
  private tradeToIngredient: Map<string, string>;
  private tradeToATC: Map<string, string>;

  constructor() {
    this.tradeToIngredient = new Map(Object.entries(BUILTIN_MAPPING));
    this.tradeToATC = new Map(Object.entries(ATC_MAPPING));
    this.synonymMap = new Map();
  }

  /**
   * Get ATC code from trade name
   */
  toATC(drugName: string): string {
    const ingredient = this.toIngredient(drugName);
    return ATC_MAPPING[ingredient] || 'UNKNOWN';
  }

  /**
   * Get ingredient name from trade name
   */
  toIngredient(drugName: string): string {
    // First check builtin mapping
    if (this.tradeToIngredient.has(drugName)) {
      return this.tradeToIngredient.get(drugName)!;
    }
    // Check synonym map
    if (this.synonymMap.has(drugName)) {
      return this.synonymMap.get(drugName)!;
    }
    // If not found, assume drug name is ingredient name
    return drugName;
  }

  /**
   * Normalize a drug record
   */
  normalize(drugRecord: { drug_code?: string; drug_name: string; dosage?: string }): NormalizedDrug {
    return {
      drug_code: drugRecord.drug_code || '',
      drug_name: drugRecord.drug_name,
      ingredient: this.toIngredient(drugRecord.drug_name),
      atc_code: this.toATC(drugRecord.drug_name),
      dosage: drugRecord.dosage || '',
    };
  }

  /**
   * Check if two drugs have the same active ingredient
   */
  sameIngredient(drugA: string, drugB: string): boolean {
    const ingA = this.toIngredient(drugA);
    const ingB = this.toIngredient(drugB);
    return ingA === ingB;
  }

  /**
   * Add a synonym mapping
   */
  addSynonym(tradeName: string, ingredient: string): void {
    this.synonymMap.set(tradeName, ingredient);
  }

  /**
   * Load a synonym map
   */
  loadSynonymMap(map: Record<string, string[]>): void {
    for (const [ingredient, tradeNames] of Object.entries(map)) {
      for (const tradeName of tradeNames) {
        this.synonymMap.set(tradeName, ingredient);
      }
    }
  }

  /**
   * Get all known trade names for an ingredient
   */
  getTradeNames(ingredient: string): string[] {
    const result: string[] = [];
    for (const [trade, ing] of this.tradeToIngredient.entries()) {
      if (ing === ingredient) {
        result.push(trade);
      }
    }
    for (const [trade, ing] of this.synonymMap.entries()) {
      if (ing === ingredient && !result.includes(trade)) {
        result.push(trade);
      }
    }
    return result;
  }
}