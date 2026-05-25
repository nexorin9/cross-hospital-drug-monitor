import dotenv from 'dotenv';
import { parsePrescriptionRequest, PrescriptionRequest } from '../data/parser';
import { overlapDetector } from '../engine/overlap_detector';
import { DosageCalculator } from '../engine/dosage_calculator';
import { llmGateway } from '../engine/llm_gateway';
import { popupRenderer } from '../output/popup_renderer';
import { auditLogger } from '../output/audit_logger';

// Load environment variables
dotenv.config();

/**
 * Parse command line arguments into a PrescriptionRequest
 */
function parseArgs(): PrescriptionRequest | null {
  const args = process.argv.slice(2);

  let patientId: string | null = null;
  let drugs: string | null = null;
  let timeWindow = 30;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--patient-id' && i + 1 < args.length) {
      patientId = args[i + 1];
      i++;
    } else if (args[i] === '--drugs' && i + 1 < args.length) {
      drugs = args[i + 1];
      i++;
    } else if (args[i] === '--time-window' && i + 1 < args.length) {
      timeWindow = parseInt(args[i + 1], 10);
      i++;
    }
  }

  if (!patientId || !drugs) {
    return null;
  }

  // Parse drugs string: "drug1:dosage1,drug2:dosage2,..."
  const drugParts = drugs.split(',');
  const currentDrugs = drugParts.map(part => {
    const [drug_name, dosage] = part.split(':');
    return { drug_name: drug_name.trim(), dosage: dosage?.trim() };
  });

  return {
    patient_id: patientId,
    current_drugs: currentDrugs,
    time_window_days: timeWindow,
  };
}

/**
 * Interactive input when no arguments provided
 */
async function interactiveInput(): Promise<PrescriptionRequest | null> {
  const readline = await import('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = (question: string): Promise<string> =>
    new Promise(resolve => rl.question(question, resolve));

  console.log('\n=== 跨院药品重叠检测 - 交互模式 ===\n');

  const patientId = await ask('请输入患者ID: ');
  const drugsStr = await ask('请输入当前药品（格式: 药品名1:剂量1,药品名2:剂量2）: ');
  const timeStr = await ask('查询时间窗口（天，默认30）: ');

  rl.close();

  const drugs = drugsStr.split(',').map(part => {
    const [drug_name, dosage] = part.split(':');
    return { drug_name: drug_name.trim(), dosage: dosage?.trim() };
  });

  return {
    patient_id: patientId.trim(),
    current_drugs: drugs,
    time_window_days: parseInt(timeStr.trim(), 10) || 30,
  };
}

/**
 * Main CLI entry point
 */
async function main() {
  // Try to parse from arguments, fall back to interactive mode
  let request = parseArgs();

  if (!request) {
    // If no args provided and stdin is interactive, use interactive mode
    if (process.stdin.isTTY) {
      request = await interactiveInput();
    } else {
      console.error('用法: npx ts-node src/cli/index.ts --patient-id <患者ID> --drugs <药品列表> [--time-window <天数>]');
      console.error('示例: npx ts-node src/cli/index.ts --patient-id P001 --drugs "阿托伐他汀钙片:20mg,氨氯地平片:5mg"');
      process.exit(1);
    }
  }

  if (!request) {
    console.error('输入无效，请重新运行');
    process.exit(1);
  }

  // Validate input
  const parseResult = parsePrescriptionRequest(request);
  if (!parseResult.success) {
    console.error(`参数错误: ${parseResult.error} (字段: ${parseResult.field})`);
    process.exit(1);
  }

  request = parseResult.data!;

  try {
    // Run detection
    const result = await overlapDetector.detect(request);

    if (result.state === 'ERROR' && result.error?.includes('超时')) {
      console.log(popupRenderer.renderTimeout(request.patient_id));
      await auditLogger.logQuery(request, result, 'TIMEOUT');
      process.exit(2);
    }

    if (result.state === 'ERROR') {
      console.log(popupRenderer.renderError(result.error || '未知错误'));
      await auditLogger.logQuery(request, result, 'ERROR');
      process.exit(99);
    }

    // Calculate dosages for detailed output
    const calculator = new DosageCalculator();
    const enrichedResult = {
      ...result,
      overlap_drugs: result.overlap_drugs.map(drug => ({
        ...drug,
        total_dosage: calculator.calculateOverlap([], { drug_name: drug.drug_name, dosage: drug.total_dosage }).totalDosage,
      })),
    };

    // Generate LLM suggestion if overlaps found
    if (result.overlap_drugs.length > 0) {
      const suggestion = await llmGateway.generateSuggestion(enrichedResult);
      console.log(popupRenderer.renderOverlap(result));
      console.log(`\n💬 LLM建议: ${suggestion}\n`);
    } else {
      console.log(popupRenderer.renderNoOverlap(request.patient_id));
    }

    // Prompt for doctor decision
    console.log(popupRenderer.renderDecisionPrompt(request.patient_id));

    const readline = await import('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const answer = await new Promise<string>(resolve => rl.question('请输入选择 (1/2): ', resolve));
    rl.close();

    let decision = 'MODIFIED';
    if (answer.trim() === '2') {
      decision = 'KEEP_ORIGINAL';
    }

    // Log the decision
    await auditLogger.logQuery(request, result, decision);

    console.log('\n✅ 决策已记录，感谢使用！');
    process.exit(0);
  } catch (error) {
    console.error(`执行失败: ${error}`);
    process.exit(99);
  }
}

// Export for testing
export { main, parseArgs };

main().catch(console.error);