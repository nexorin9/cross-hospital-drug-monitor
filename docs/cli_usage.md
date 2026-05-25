# Cross-Hospital Drug Monitor - CLI 使用文档

## 概述

跨院药品监控CLI用于在医生开具处方时，自动查询区域EHR共享平台，检测患者近30天内在其他医院的同类药品开方记录，辅助医生避免重复用药。

## 安装

```bash
# 安装依赖
npm install

# 构建项目
npm run build

# 运行CLI
npx ts-node src/cli/index.ts --patient-id P001 --drugs "立普妥:20mg×1次/日"
```

## 命令行参数

| 参数 | 必填 | 说明 | 示例 |
|------|------|------|------|
| `--patient-id` | 是 | 患者ID | `--patient-id P001` |
| `--drugs` | 是 | 当前开具的药品（格式：药品名:剂量） | `--drugs "立普妥:20mg×1次/日"` |
| `--time-window` | 否 | 查询时间窗口（天），默认30 | `--time-window 30` |

## 交互式输入

如果不提供参数，CLI会进入交互式输入模式：

```bash
npx ts-node src/cli/index.ts
```

提示顺序：
1. 输入患者ID
2. 输入药品信息（格式：药品名:剂量，可用逗号分隔多个药品）
3. 输入时间窗口（天），直接回车使用默认值30

## 使用示例

### 示例1：检测跨院重叠

```bash
npx ts-node src/cli/index.ts --patient-id P001 --drugs "立普妥:20mg×1次/日"
```

输出：
```
[检测结果] 患者 P001 在近30天内在其他医院已有相同成分药品记录：

  药品：阿托伐他汀钙片（成分名）
  跨院记录：
    - 市第一医院 | 2026-05-20 | 20mg×1次/日
    - 市第二医院 | 2026-05-18 | 20mg×1次/日

建议：请与患者确认后调整处方。
```

### 示例2：无重叠

```bash
npx ts-node src/cli/index.ts --patient-id P002 --drugs "诺和锐30:30iu×2次/日"
```

输出：
```
[检测结果] 患者 P002 在近30天内无跨院同名药品记录。
```

### 示例3：查询超时降级

```bash
MOCK_EHR=false EHR_TIMEOUT_MS=500 npx ts-node src/cli/index.ts --patient-id P001 --drugs "立普妥:20mg×1次/日"
```

输出：
```
[警告] 区域EHR平台查询超时（5秒），可手动确认患者用药史。
建议：与患者确认近期在其他医院的开药情况。
```

## 退出码

| 退出码 | 说明 |
|--------|------|
| 0 | 成功（可能有或无重叠） |
| 1 | 参数错误（缺少必需参数或格式错误） |
| 2 | EHR超时（查询超时但已返回降级结果） |
| 99 | 异常错误（程序内部错误） |

## 环境变量

通过 `.env` 文件或环境变量配置：

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `EHR_API_URL` | `http://localhost:8080/ehr` | EHR平台API地址 |
| `EHR_TIMEOUT_MS` | `5000` | EHR查询超时（毫秒） |
| `MOCK_EHR` | `true` | 是否使用Mock EHR数据 |
| `MOCK_LLM` | `true` | 是否使用Mock LLM话术 |
| `LOG_DIR` | `./logs` | 日志目录 |
| `COLOR_ENABLED` | `true` | 是否启用彩色输出 |

## 医生决策记录

检测到重叠后，医生需要做出决策：

1. **修改处方**：系统记录决策并更新处方
2. **坚持原处方**：需要输入坚持原因（如"患者要求"、"病情需要"等）

决策记录会保存在 `logs/audit/audit_YYYYMMDD.log` 中，供后续处方点评和内审使用。

## 故障排除

### EHR连接失败

检查：
1. `EHR_API_URL` 配置是否正确
2. 网络连接是否正常
3. EHR平台服务是否可用

### Mock数据不足

如需添加更多测试患者，修改 `src/data/ehr_client.ts` 中的 `MOCK_PATIENT_DATA` 对象。

### 日志位置

- 审计日志：`logs/audit/audit_YYYYMMDD.log`
- 运行日志：查看控制台输出