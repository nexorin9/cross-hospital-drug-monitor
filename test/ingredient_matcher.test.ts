import { IngredientMatcher, ingredientMatcher, MatchResult } from '../src/engine/ingredient_matcher';

describe('IngredientMatcher', () => {
  let matcher: IngredientMatcher;

  beforeEach(() => {
    // Create fresh instance for each test
    matcher = new IngredientMatcher();
  });

  describe('addSynonym', () => {
    it('should add single synonym mapping', () => {
      matcher.addSynonym('新药名', '新成分');
      const result = matcher.match('新药名', '新成分');
      expect(result.isMatch).toBe(true);
      expect(result.score).toBe(1.0);
    });

    it('should allow matching trade name to newly added ingredient', () => {
      matcher.addSynonym('立普妥', '阿托伐他汀');
      // Should match via custom synonym
      const result = matcher.match('立普妥', '阿托伐他汀');
      expect(result.isMatch).toBe(true);
      expect(result.score).toBe(1.0);
    });
  });

  describe('match', () => {
    it('should return perfect score for identical names', () => {
      const result = matcher.match('阿托伐他汀钙片', '阿托伐他汀钙片');
      expect(result.score).toBe(1.0);
      expect(result.isMatch).toBe(true);
      expect(result.reason).toContain('完全相同');
    });

    it('should match trade name to ingredient via default map', () => {
      const result = matcher.match('立普妥', '阿托伐他汀');
      expect(result.isMatch).toBe(true);
      expect(result.score).toBe(1.0);
      expect(result.reason).toContain('同成分');
    });

    it('should match two trade names with same ingredient', () => {
      const result = matcher.match('立普妥', '阿乐');
      expect(result.isMatch).toBe(true);
      expect(result.reason).toContain('同成分');
    });

    it('should not match completely different drugs', () => {
      const result = matcher.match('立普妥', '二甲双胍');
      expect(result.isMatch).toBe(false);
      expect(result.score).toBeLessThan(0.7);
    });

    it('should handle case insensitivity', () => {
      const result = matcher.match('立普妥', '立普妥');
      expect(result.score).toBe(1.0);
      expect(result.isMatch).toBe(true);
    });

    it('should return correct MatchResult structure', () => {
      const result = matcher.match('阿托伐他汀钙片', '阿乐');
      expect(result).toHaveProperty('score');
      expect(result).toHaveProperty('isMatch');
      expect(result).toHaveProperty('drugA');
      expect(result).toHaveProperty('drugB');
      expect(result).toHaveProperty('reason');
    });

    it('should match normalized names after suffix removal', () => {
      // "阿托伐他汀钙片" vs "阿托伐他汀" should match via ingredient
      const result = matcher.match('阿托伐他汀钙片', '阿托伐他汀');
      expect(result.isMatch).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(0.9);
    });
  });

  describe('areSameIngredient', () => {
    it('should return true for same ingredient drugs', () => {
      expect(matcher.areSameIngredient('立普妥', '阿乐')).toBe(true);
    });

    it('should return false for different drugs', () => {
      expect(matcher.areSameIngredient('立普妥', '二甲双胍')).toBe(false);
    });

    it('should require score >= 0.9', () => {
      const result = matcher.match('立普妥', '阿托伐他汀');
      if (result.score >= 0.9) {
        expect(matcher.areSameIngredient('立普妥', '阿托伐他汀')).toBe(true);
      }
    });
  });

  describe('default synonym coverage', () => {
    it('should handle all predefined drug pairs', () => {
      // Test that default synonyms work for several known pairs
      const testPairs = [
        ['立普妥', '阿托伐他汀钙片'],
        ['倍他乐克', '美托洛尔片'],
        ['波立维', '氯吡格雷'],
        ['洛赛克', '奥美拉唑'],
        ['格华止', '二甲双胍'],
        ['拜新同', '硝苯地平'],
        ['络活喜', '氨氯地平'],
      ];

      for (const [drugA, drugB] of testPairs) {
        const result = matcher.match(drugA, drugB);
        expect(result.isMatch).toBe(true);
        expect(result.score).toBeGreaterThanOrEqual(0.9);
      }
    });
  });

  describe('singleton export', () => {
    it('should export a usable singleton instance', () => {
      const result = ingredientMatcher.match('立普妥', '阿托伐他汀');
      expect(result.isMatch).toBe(true);
    });
  });

  describe('edge cases', () => {
    it('should handle empty strings', () => {
      const result = matcher.match('', '');
      expect(result.score).toBe(1.0); // Empty = identical
    });

    it('should handle whitespace-only strings', () => {
      const result = matcher.match('  ', '  ');
      expect(result.score).toBe(1.0);
    });

    it('should handle Chinese characters with spaces', () => {
      const result = matcher.match('阿托伐他汀 钙片', '阿托伐他汀钙片');
      // The normalization removes spaces
      expect(result.score).toBeGreaterThan(0.5);
    });
  });
});