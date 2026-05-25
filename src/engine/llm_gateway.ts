import { OverlapResult } from './overlap_detector';

// Re-export OverlapResult for use in this module
export { OverlapResult } from './overlap_detector';

/**
 * LLM Gateway - generates patient communication suggestions for drug overlap warnings
 */
export class LLMGateway {
  private mockMode: boolean;

  constructor(mockMode?: boolean) {
    // Default to mock mode if MOCK_LLM environment variable is set
    this.mockMode = mockMode ?? (process.env.MOCK_LLM === 'true');
  }

  /**
   * Generate a suggestion for the doctor on how to communicate the overlap to the patient
   */
  async generateSuggestion(overlapResult: OverlapResult): Promise<string> {
    if (this.mockMode || !process.env.OPENAI_API_KEY) {
      return this.getMockSuggestion(overlapResult);
    }

    try {
      return await this.callLLMApi(overlapResult);
    } catch (error) {
      console.warn('[LLMGateway] LLM API call failed, using fallback suggestion:', error);
      return this.getFallbackSuggestion(overlapResult);
    }
  }

  /**
   * Mock suggestion - used when MOCK_LLM=true or no API key
   */
  private getMockSuggestion(overlapResult: OverlapResult): string {
    if (overlapResult.state === 'NO_OVERLAP') {
      return '未发现跨院药品重叠，可正常开具处方。';
    }

    if (overlapResult.state === 'ERROR') {
      return `查询异常（${overlapResult.error || '未知错误'}），建议与患者确认用药史后谨慎开方。`;
    }

    const overlapCount = overlapResult.overlap_drugs.length;
    const firstFew = overlapResult.overlap_drugs.slice(0, 3);
    const drugList = firstFew.map(d => `${d.drug_name}（${d.other_hospital}）`).join('、');

    let suggestion = `患者在近${overlapResult.query_time_ms > 0 ? '30' : ''}天内在其他医院已有相同成分药品记录：${drugList}`;
    if (overlapCount > 3) {
      suggestion += `等${overlapCount}种药品`;
    }
    suggestion += '。建议与患者确认后调整处方，或在处方上注明原因以便审核。';

    return suggestion;
  }

  /**
   * Fallback suggestion when LLM API fails
   */
  private getFallbackSuggestion(overlapResult: OverlapResult): string {
    const overlapCount = overlapResult.overlap_drugs.length;
    if (overlapCount === 0) {
      return '未发现跨院药品重叠，可正常开具处方。';
    }

    return `发现${overlapCount}种跨院重叠药品，建议与患者确认近期用药史后调整处方。如无法确认，可在处方上注明「已告知患者」以便审核流程追溯。`;
  }

  /**
   * Call external LLM API (stub implementation)
   */
  private async callLLMApi(overlapResult: OverlapResult): Promise<string> {
    const apiKey = process.env.OPENAI_API_KEY;
    const apiUrl = process.env.LLM_API_URL || 'https://api.openai.com/v1/chat/completions';

    if (!apiKey) {
      throw new Error('OPENAI_API_KEY not configured');
    }

    const payload = {
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: '你是一位医院药房审核助手，帮助医生生成与患者沟通药品重叠的规范话术。要求：1）语言通俗易懂；2）不引发患者恐慌；3）建议明确。'
        },
        {
          role: 'user',
          content: this.buildPrompt(overlapResult)
        }
      ],
      temperature: 0.7,
      max_tokens: 200
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`LLM API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content;
    return content || this.getFallbackSuggestion(overlapResult);
  }

  /**
   * Build prompt for LLM based on overlap result
   */
  private buildPrompt(overlapResult: OverlapResult): string {
    const overlapCount = overlapResult.overlap_drugs.length;
    if (overlapCount === 0) {
      return '患者：XXX，无跨院药品重叠。请生成简短确认话术。';
    }

    const drugs = overlapResult.overlap_drugs.map(d =>
      `- ${d.drug_name}（${d.other_hospital}，${d.last_prescribe_date}，累计${d.total_dosage}）`
    ).join('\n');

    return `患者ID：${overlapResult.patient_id}\n发现${overlapCount}种跨院重叠药品：\n${drugs}\n请生成一段医生与患者沟通的话术，简明易懂，不超过100字。`;
  }

  /**
   * Check if running in mock mode
   */
  isMockMode(): boolean {
    return this.mockMode;
  }
}

// Export singleton for convenience
export const llmGateway = new LLMGateway();