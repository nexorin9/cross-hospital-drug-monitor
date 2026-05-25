/**
 * Ingredient Matcher - DSL for fuzzy matching drug names based on ingredients
 */

export interface MatchResult {
  score: number; // 0-1 confidence score
  isMatch: boolean;
  drugA: string;
  drugB: string;
  reason?: string;
}

/**
 * Default synonym map for common drug name -> ingredient mappings
 */
const DEFAULT_SYNONYM_MAP: Record<string, string[]> = {
  '阿托伐他汀钙片': ['阿托伐他汀', 'Atorvastatin'],
  '立普妥': ['阿托伐他汀', 'Atorvastatin'],
  '阿乐': ['阿托伐他汀', 'Atorvastatin'],
  '美托洛尔片': ['美托洛尔', 'Metoprolol'],
  '倍他乐克': ['美托洛尔', 'Metoprolol'],
  '比索洛尔': ['比索洛尔', 'Bisoprolol'],
  '康可': ['比索洛尔', 'Bisoprolol'],
  '氯吡格雷': ['氯吡格雷', 'Clopidogrel'],
  '波立维': ['氯吡格雷', 'Clopidogrel'],
  '泰嘉': ['氯吡格雷', 'Clopidogrel'],
  '奥美拉唑': ['奥美拉唑', 'Omeprazole'],
  '洛赛克': ['奥美拉唑', 'Omeprazole'],
  '泮托拉唑': ['泮托拉唑', 'Pantoprazole'],
  '兰索拉唑': ['兰索拉唑', 'Lansoprazole'],
  '瑞舒伐他汀钙片': ['瑞舒伐他汀', 'Rosuvastatin'],
  '可特': ['瑞舒伐他汀', 'Rosuvastatin'],
  '二甲双胍': ['二甲双胍', 'Metformin'],
  '格华止': ['二甲双胍', 'Metformin'],
  '硝苯地平': ['硝苯地平', 'Nifedipine'],
  '拜新同': ['硝苯地平', 'Nifedipine'],
  '氨氯地平': ['氨氯地平', 'Amlodipine'],
  '络活喜': ['氨氯地平', 'Amlodipine'],
};

export class IngredientMatcher {
  private synonymMap: Map<string, string>;

  constructor() {
    this.synonymMap = new Map();
    // Load default synonyms
    this.loadSynonymMap(DEFAULT_SYNONYM_MAP);
  }

  /**
   * Load a synonym map from a record object
   * @param map Record where key is trade name and value is array of ingredient names (first one is canonical)
   */
  loadSynonymMap(map: Record<string, string[]>): void {
    for (const [tradeName, ingredients] of Object.entries(map)) {
      if (ingredients.length === 0) continue;
      // Use the FIRST ingredient as canonical (prefer Chinese name)
      const canonicalIngredient = ingredients[0];
      // Map trade name to canonical ingredient
      this.synonymMap.set(tradeName.toLowerCase(), canonicalIngredient);
      // Also map the ingredient itself
      this.synonymMap.set(canonicalIngredient.toLowerCase(), canonicalIngredient);
      // Also map English synonyms (if any additional ones beyond the first)
      for (let i = 1; i < ingredients.length; i++) {
        this.synonymMap.set(ingredients[i].toLowerCase(), canonicalIngredient);
      }
    }
  }

  /**
   * Add a synonym mapping (trade name -> ingredient)
   */
  addSynonym(tradeName: string, ingredient: string): void {
    this.synonymMap.set(tradeName.toLowerCase(), ingredient);
    // Also map the ingredient itself for lookup
    this.synonymMap.set(ingredient.toLowerCase(), ingredient);
  }

  /**
   * Match two drug names and return a confidence score
   */
  match(drugA: string, drugB: string): MatchResult {
    const nameA = drugA.toLowerCase().trim();
    const nameB = drugB.toLowerCase().trim();

    // Exact match
    if (nameA === nameB) {
      return {
        score: 1.0,
        isMatch: true,
        drugA,
        drugB,
        reason: '完全相同',
      };
    }

    // Get ingredients
    const ingredientA = this.getIngredient(nameA);
    const ingredientB = this.getIngredient(nameB);

    // Same ingredient
    if (ingredientA && ingredientB && ingredientA === ingredientB) {
      return {
        score: 1.0,
        isMatch: true,
        drugA,
        drugB,
        reason: `同成分：${ingredientA}`,
      };
    }

    // Partial match via synonyms
    const normalizedA = this.normalizeForComparison(nameA);
    const normalizedB = this.normalizeForComparison(nameB);

    if (normalizedA && normalizedB && normalizedA === normalizedB) {
      return {
        score: 0.95,
        isMatch: true,
        drugA,
        drugB,
        reason: '标准化后相同',
      };
    }

    // Similarity based on character overlap
    const similarity = this.calculateSimilarity(normalizedA || nameA, normalizedB || nameB);
    if (similarity > 0.7) {
      return {
        score: similarity,
        isMatch: similarity >= 0.85,
        drugA,
        drugB,
        reason: similarity >= 0.85 ? '高度相似' : '可能相关',
      };
    }

    return {
      score: similarity,
      isMatch: false,
      drugA,
      drugB,
      reason: '不匹配',
    };
  }

  /**
   * Get the canonical ingredient for a drug name
   */
  private getIngredient(name: string): string | undefined {
    return this.synonymMap.get(name.toLowerCase());
  }

  /**
   * Normalize a drug name for comparison
   * Remove common suffixes, spaces, etc.
   */
  private normalizeForComparison(name: string): string | undefined {
    if (!name) return undefined;

    // Remove common drug name suffixes
    const normalized = name
      .replace(/\s*(片|胶囊|注射液|缓释片|控释片|丸|颗粒|粉针|注射用)\s*$/g, '')
      .replace(/\s+/g, '')
      .trim();

    return normalized.length > 0 ? normalized : undefined;
  }

  /**
   * Calculate simple character-based similarity
   */
  private calculateSimilarity(a: string, b: string): number {
    if (!a || !b) return 0;
    if (a === b) return 1;

    const lenA = a.length;
    const lenB = b.length;
    if (lenA === 0 || lenB === 0) return 0;

    // Simple Jaccard-like similarity for Chinese characters
    const setA = new Set(a.split(''));
    const setB = new Set(b.split(''));

    let intersection = 0;
    for (const char of setA) {
      if (setB.has(char)) intersection++;
    }

    const union = setA.size + setB.size - intersection;
    return union > 0 ? intersection / union : 0;
  }

  /**
   * Check if two drugs are considered the same ingredient
   */
  areSameIngredient(drugA: string, drugB: string): boolean {
    const result = this.match(drugA, drugB);
    return result.isMatch && result.score >= 0.9;
  }
}

// Export singleton for convenience
export const ingredientMatcher = new IngredientMatcher();