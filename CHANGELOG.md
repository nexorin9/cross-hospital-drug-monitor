# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-05-25

### Added

- **核心功能**
  - 跨院药品重叠检测状态机（IDLE→QUERYING→DETECTED/NO_OVERLAP/ERROR）
  - 药品成分标准化（商品名↔成分名↔ATC编码三角映射）
  - EHR接口适配器（支持Mock模式和真实API对接）
  - LLM话术生成网关（支持Mock/Real模式切换）
  - CLI弹窗渲染器（支持彩色输出和边界截断）
  - 审计日志记录器（日志轮转、脱敏patient_id）

- **测试覆盖**
  - 单元测试（13个测试套件，174个测试用例）
  - 端到端集成测试
  - 性能和边界测试

- **文档**
  - CLI使用文档（docs/cli_usage.md）
  - API接口文档（docs/api.md）
  - 系统架构文档（docs/architecture.md）
  - 样例数据说明（data/README.md）

- **开发工具**
  - ESLint + Prettier 代码规范配置
  - Jest 测试框架配置（覆盖率报告）
  - TypeScript 严格模式编译

- **示例数据**
  - 示例患者数据（4个患者，含跨院记录）
  - 药品成分映射表（24条常见药品）
  - EHR响应示例（正常+错误场景）

### Features

- **数据采集**
  - `src/data/ehr_client.ts` - 区域EHR平台适配器
  - `src/data/drug_normalizer.ts` - 药品成分标准化
  - `src/data/parser.ts` - 输入解析与校验

- **业务引擎**
  - `src/engine/overlap_detector.ts` - 重叠检测状态机
  - `src/engine/dosage_calculator.ts` - 剂量叠加计算
  - `src/engine/llm_gateway.ts` - LLM话术生成
  - `src/engine/ingredient_matcher.ts` - 成分匹配DSL

- **输出模块**
  - `src/output/popup_renderer.ts` - CLI弹窗渲染
  - `src/output/audit_logger.ts` - 审计日志

- **基础设施**
  - `src/config/index.ts` - 配置管理
  - `src/errors/index.ts` - 统一错误处理

### Configuration

环境变量支持：
- `EHR_API_URL` - EHR平台API地址
- `EHR_TIMEOUT_MS` - 查询超时时间
- `MOCK_EHR` / `MOCK_LLM` - Mock模式切换
- `LOG_DIR` / `LOG_MAX_SIZE_BYTES` - 日志配置

---

## 版本说明

- **v0.1.0**：初始版本，包含跨院药品重叠检测的核心功能