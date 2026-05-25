import { DrugNormalizer, NormalizedDrug } from '../src/data/drug_normalizer';

describe('DrugNormalizer', () => {
  let normalizer: DrugNormalizer;

  beforeEach(() => {
    normalizer = new DrugNormalizer();
  });

  describe('toIngredient', () => {
    it('should return ingredient for known trade name', () => {
      expect(normalizer.toIngredient('立普妥')).toBe('阿托伐他汀钙片');
      expect(normalizer.toIngredient('格华止')).toBe('二甲双胍');
      expect(normalizer.toIngredient('拜糖平')).toBe('阿卡波糖');
    });

    it('should return trade name as-is if not in mapping', () => {
      expect(normalizer.toIngredient('未知药品')).toBe('未知药品');
    });

    it('should return ingredient for synonym added via addSynonym', () => {
      normalizer.addSynonym('测试药品', '测试成分');
      expect(normalizer.toIngredient('测试药品')).toBe('测试成分');
    });
  });

  describe('toATC', () => {
    it('should return correct ATC code for known drugs', () => {
      expect(normalizer.toATC('立普妥')).toBe('C10AA05');
      expect(normalizer.toATC('格华止')).toBe('A10BA02');
    });

    it('should return UNKNOWN for unknown drugs', () => {
      expect(normalizer.toATC('未知药品')).toBe('UNKNOWN');
    });
  });

  describe('normalize', () => {
    it('should normalize a drug record', () => {
      const result = normalizer.normalize({
        drug_code: 'C10AA05',
        drug_name: '立普妥',
        dosage: '20mg',
      });
      expect(result).toEqual({
        drug_code: 'C10AA05',
        drug_name: '立普妥',
        ingredient: '阿托伐他汀钙片',
        atc_code: 'C10AA05',
        dosage: '20mg',
      });
    });

    it('should handle drug record without drug_code', () => {
      const result = normalizer.normalize({
        drug_name: '立普妥',
        dosage: '20mg',
      });
      expect(result.drug_code).toBe('');
      expect(result.ingredient).toBe('阿托伐他汀钙片');
    });
  });

  describe('sameIngredient', () => {
    it('should return true for same ingredient drugs', () => {
      expect(normalizer.sameIngredient('立普妥', '阿乐')).toBe(true);
    });

    it('should return false for different ingredient drugs', () => {
      expect(normalizer.sameIngredient('立普妥', '格华止')).toBe(false);
    });
  });

  describe('loadSynonymMap', () => {
    it('should load synonym map correctly', () => {
      normalizer.loadSynonymMap({
        '阿托伐他汀钙片': ['立普妥', '阿乐'],
        '二甲双胍': ['格华止'],
      });
      expect(normalizer.toIngredient('立普妥')).toBe('阿托伐他汀钙片');
      expect(normalizer.toIngredient('格华止')).toBe('二甲双胍');
    });
  });

  describe('getTradeNames', () => {
    it('should return all trade names for an ingredient', () => {
      const tradeNames = normalizer.getTradeNames('阿托伐他汀钙片');
      expect(tradeNames).toContain('立普妥');
      expect(tradeNames).toContain('阿乐');
    });
  });
});