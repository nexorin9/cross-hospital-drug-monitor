# Cross-Hospital Drug Monitor - API 文档

## 模块结构

```
src/
├── cli/index.ts        # CLI 入口
├── config/index.ts     # 配置管理
├── data/
│   ├── ehr_client.ts       # EHR 客户端
│   ├── drug_normalizer.ts   # 药品标准化
│   └── parser.ts           # 输入解析
├── engine/
│   ├── overlap_detector.ts  # 重叠检测状态机
│   ├── dosage_calculator.ts  # 剂量计算
│   ├── llm_gateway.ts       # LLM 话术生成
│   └── ingredient_matcher.ts # 成分匹配
├── output/
│   ├── popup_renderer.ts    # 弹窗渲染
│   └── audit_logger.ts      # 审计日志
└── errors/index.ts      # 错误处理
```

## 核心接口

### PrescriptionRequest

处方查询请求接口。

```typescript
interface PrescriptionRequest {
  patient_id: string;           // 患者ID
  current_drugs: DrugRecord[];  // 当前开具的药品
  time_window_days: number;     // 查询时间窗口（天）
}

interface DrugRecord {
  drug_code: string;   // 药品编码
  drug_name: string;   // 药品名称
  dosage: string;      // 剂量（如 "20mg×1次/日"）
}
```

### OverlapResult

重叠检测结果接口。

```typescript
interface OverlapResult {
  patient_id: string;
  has_overlap: boolean;
  overlap_drugs: OverlapDrug[];
  llm_suggestion: string;
  query_time: string;
  source: 'ehr' | 'mock' | 'timeout';
}

interface OverlapDrug {
  drug_name: string;        // 成分名
  other_hospital: string;   // 其他医院
  last_prescribe_date: string; // 最近处方日期
  total_dosage: string;     // 累计剂量
}
```

## EHRClient

区域EHR平台客户端。

```typescript
class EHRClient {
  // 查询患者跨院用药历史
  async queryPatientDrugHistory(
    patient_id: string,
    time_window_days: number = 30
  ): Promise<PatientDrugHistory>
}

interface PatientDrugHistory {
  patient_id: string;
  records: DrugRecord[];
}
```

**降级策略**：
- 网络超时 → 抛出 `EhrTimeoutError`
- 认证失败 → 抛出 `AuthFailedError`
- Mock模式（localhost URL）→ 返回模拟数据

## DrugNormalizer

药品成分标准化工具。

```typescript
class DrugNormalizer {
  // 根据商品名查ATC编码
  toATC(drug_name: string): string

  // 根据商品名查成分名
  toIngredient(drug_name: string): string

  // 标准化药品记录
  normalize(drug_record: DrugRecord): NormalizedDrug

  // 判断两个药品是否同一成分
  sameIngredient(drugA: DrugRecord, drugB: DrugRecord): boolean

  // 添加同义词映射
  addSynonym(trade_name: string, ingredient: string): void

  // 加载同义词映射表
  loadSynonymMap(map: Record<string, string[]>): void
}

interface NormalizedDrug {
  trade_name: string;
  generic_name: string;
  atc_code: string;
}
```

## OverlapDetector

跨院药品重叠检测状态机。

```typescript
class OverlapDetector {
  // 检测重叠
  async detect(request: PrescriptionRequest): Promise<OverlapResult>

  // 状态机状态
  // IDLE → QUERYING → DETECTED / NO_OVERLAP / ERROR
}
```

**状态转换**：
- `IDLE`：初始状态
- `QUERYING`：正在查询EHR
- `DETECTED`：发现重叠
- `NO_OVERLAP`：无重叠
- `ERROR`：查询错误

## DosageCalculator

剂量叠加计算器。

```typescript
class DosageCalculator {
  // 解析剂量字符串
  parseDosage(dosage_str: string): Dosage

  // 合并同单位剂量
  sumDosages(dosages: Dosage[]): Dosage

  // 计算重叠剂量
  calculateOverlap(records: DrugRecordEx[], target: DrugRecordEx): OverlapSummary

  // 单位转换
  convertUnit(value: number, from: string, to: string): number
}

interface Dosage {
  value: number;
  unit: string;  // mg, g, ml, iu 等
}

interface OverlapSummary {
  drug_name: string;
  total_dosage: string;
  record_count: number;
  hospitals: string[];
}
```

## LLMGateway

LLM话术生成网关。

```typescript
class LLMGateway {
  // 生成建议话术
  async generateSuggestion(overlap_result: OverlapResult): Promise<string>
}
```

**配置**：
- `MOCK_LLM=true`：返回预设话术
- `MOCK_LLM=false`：调用真实LLM API

## AuditLogger

审计日志记录器。

```typescript
class AuditLogger {
  // 记录查询
  logQuery(
    request: PrescriptionRequest,
    result: OverlapResult,
    doctor_decision: string
  ): void

  // 按日期读取日志
  readLogs(date: string): AuditLogEntry[]
}

interface AuditLogEntry {
  timestamp: string;
  patient_id: string;
  overlap_count: number;
  decision: string;
  decision_reason?: string;
}
```

**日志轮转**：单文件 > 5MB 时自动创建新文件。

## Parser

输入解析器。

```typescript
function parsePrescriptionRequest(input: unknown): ParsedResult

interface ParsedResult {
  success: boolean;
  data?: PrescriptionRequest;
  error?: string;
}
```

**校验规则**：
- `patient_id`：非空字符串
- `current_drugs`：非空数组
- `time_window_days`：默认30，正整数