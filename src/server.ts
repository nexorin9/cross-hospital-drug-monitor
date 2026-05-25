import express, { Request, Response, NextFunction } from 'express';
import { AuditLogger } from './output/audit_logger';
import { parsePrescriptionRequest } from './data/parser';
import { OverlapDetector } from './engine/overlap_detector';
import { DosageCalculator } from './engine/dosage_calculator';
import { LLMGateway } from './engine/llm_gateway';
import { EhrTimeoutError, AuthFailedError, ParseError } from './errors';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const auditLogger = new AuditLogger();
const overlapDetector = new OverlapDetector();
const dosageCalculator = new DosageCalculator();
const llmGateway = new LLMGateway();

app.use((req: Request, _res: Response, next: NextFunction) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path}`);
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'cross-hospital-drug-monitor'
  });
});

app.post('/api/prescription/check', async (req: Request, res: Response) => {
  const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  try {
    const parseResult = parsePrescriptionRequest(req.body);

    if (!parseResult.success || !parseResult.data) {
      res.status(400).json({
        requestId,
        success: false,
        error: {
          code: 'PARSE_ERROR',
          message: parseResult.error || '无效的请求数据'
        }
      });
      return;
    }

    const parsedRequest = parseResult.data;

    const overlapResult = await overlapDetector.detect(parsedRequest);

    const dosageSummary = dosageCalculator.calculateOverlap(
      overlapResult.overlap_drugs.map(d => ({
        drug_name: d.drug_name,
        dosage: d.total_dosage,
        hospital: d.other_hospital,
        date: d.last_prescribe_date
      })) as any,
      parsedRequest.current_drugs[0]
    );

    const suggestion = await llmGateway.generateSuggestion(overlapResult);

    await auditLogger.logQuery(
      parsedRequest,
      overlapResult,
      'system_check'
    );

    res.json({
      requestId,
      success: true,
      data: {
        overlapCount: overlapResult.overlap_drugs.length,
        overlapDrugs: overlapResult.overlap_drugs,
        suggestion,
        dosageSummary
      }
    });

  } catch (error) {
    console.error(`[${requestId}] Error:`, error);

    if (error instanceof EhrTimeoutError) {
      return res.status(504).json({
        requestId,
        success: false,
        error: {
          code: 'EHR_TIMEOUT',
          message: '区域EHR平台查询超时，请稍后重试或手动确认'
        }
      });
    }

    if (error instanceof AuthFailedError) {
      return res.status(401).json({
        requestId,
        success: false,
        error: {
          code: 'EHR_AUTH_FAILED',
          message: '区域EHR平台认证失败'
        }
      });
    }

    if (error instanceof ParseError) {
      return res.status(400).json({
        requestId,
        success: false,
        error: {
          code: 'PARSE_ERROR',
          message: error.message
        }
      });
    }

    res.status(500).json({
      requestId,
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '服务内部错误'
      }
    });
  }
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: {
      code: 'UNHANDLED_ERROR',
      message: '未处理的异常'
    }
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`[${new Date().toISOString()}] Cross-Hospital Drug Monitor API Server`);
    console.log(`[${new Date().toISOString()}] Listening on port ${PORT}`);
    console.log(`[${new Date().toISOString()}] Health check: http://localhost:${PORT}/api/health`);
  });
}

export default app;