# 跨院药品重叠监测工具

## 项目简介

跨院药品重叠监测工具（Cross-Hospital Drug Monitor）是一款面向门诊医生的处方安全辅助系统。当医生在医生站开具处方时，系统自动查询区域EHR共享平台，返回该患者近30天内在其他医院的同类药品开方记录，并生成患者沟通话术，帮助医生在保证用药安全的同时，提升与患者的沟通效率。

## 核心功能

- **实时跨院查询**：对接区域EHR共享平台，查询患者在其他医院的开药历史
- **成分三角映射**：支持商品名↔成分名↔ATC编码的标准化映射与等价判断
- **剂量叠加检测**：在时间窗口内计算同一成分药品的累积剂量，判断是否超出安全阈值
- **LLM话术生成**：自动生成患者沟通建议，降低医患沟通成本
- **审计日志**：记录每次查询与医生决策，供处方点评和内审

## 技术栈

- **主程序**：Node.js / TypeScript
- **LLM微服务**：Python / FastAPI（可选）

## 项目结构

```
cross-hospital-drug-monitor/
├── src/
│   ├── data/           # 数据采集模块
│   │   ├── ehr_client.ts      # EHR接口适配器
│   │   ├── drug_normalizer.ts # 药品成分标准化
│   │   └── parser.ts         # 输入解析与校验
│   ├── engine/         # 业务规则引擎
│   │   ├── overlap_detector.ts   # 重叠检测状态机
│   │   ├── dosage_calculator.ts   # 剂量叠加计算
│   │   ├── llm_gateway.ts        # LLM话术生成网关
│   │   └── ingredient_matcher.ts # 成分匹配DSL
│   ├── output/         # 输出模块
│   │   ├── popup_renderer.ts # CLI弹窗渲染
│   │   └── audit_logger.ts   # 审计日志记录
│   ├── cli/            # CLI入口
│   └── config/         # 配置管理
├── test/               # 单元测试
├── data/                # 样例数据
└── docs/                # 文档
```

## 安装

```bash
# 克隆项目
git clone <project-url>
cd cross-hospital-drug-monitor

# 安装依赖
npm install

# 构建项目
npm run build
```

## 快速开始

```bash
# 1. 配置环境变量
cp .env.example .env

# 2. 查看帮助
npm run dev -- --help

# 3. 运行演示脚本
bash demo.sh

# 4. 查询患者跨院用药记录（CLI 交互模式）
npm run dev

# 5. 查询患者跨院用药记录（命令行参数模式）
npm run dev -- --patient-id P001 --drugs "立普妥:20mg×1次/日"
```

## 配置说明

通过 `.env` 文件或环境变量配置：

```bash
# 复制示例配置
cp .env.example .env

# 编辑 .env
nano .env
```

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `EHR_API_URL` | 区域EHR平台API地址 | `http://localhost:8080/ehr` |
| `EHR_TIMEOUT_MS` | EHR查询超时时间（毫秒） | `5000` |
| `EHR_API_TOKEN` | EHR平台认证Token | `your_token_here` |
| `MOCK_EHR` | 是否使用Mock EHR数据（测试用） | `true` |
| `MOCK_LLM` | 是否使用Mock LLM话术（测试用） | `true` |
| `LOG_DIR` | 审计日志目录 | `./logs` |
| `LOG_MAX_SIZE_BYTES` | 日志文件最大大小（字节） | `5242880`（5MB） |
| `COLOR_ENABLED` | 是否启用彩色输出 | `true` |

## 项目结构

```
cross-hospital-drug-monitor/
├── .env.example              # 环境变量示例
├── .eslintrc.json            # ESLint 配置
├── .gitignore                # Git 忽略文件
├── .prettierrc               # Prettier 配置
├── package.json              # 项目配置
├── tsconfig.json             # TypeScript 配置
├── jest.config.js            # Jest 测试配置
├── README.md                 # 本文件
├── buymeacoffee.png          # 打赏图片
├── demo.sh                   # 演示脚本
├── src/
│   ├── cli/
│   │   └── index.ts          # CLI 入口
│   ├── config/
│   │   └── index.ts          # 配置管理
│   ├── data/
│   │   ├── ehr_client.ts     # EHR接口适配器（Mock/Real）
│   │   ├── drug_normalizer.ts # 药品成分标准化
│   │   └── parser.ts         # 输入解析与校验
│   ├── engine/
│   │   ├── overlap_detector.ts   # 重叠检测状态机
│   │   ├── dosage_calculator.ts   # 剂量叠加计算
│   │   ├── llm_gateway.ts        # LLM话术生成网关
│   │   └── ingredient_matcher.ts # 成分匹配DSL
│   ├── errors/
│   │   └── index.ts          # 统一错误处理
│   └── output/
│       ├── popup_renderer.ts # CLI弹窗渲染
│       └── audit_logger.ts   # 审计日志记录
├── test/                     # 测试文件
│   ├── *.test.ts             # 单元测试
│   └── e2e/                  # 端到端测试
├── data/                     # 样例数据
│   ├── sample_patients.json  # 示例患者数据
│   ├── sample_drugs.json     # 药品成分映射表
│   ├── sample_ehr_response.json # EHR响应示例
│   └── README.md             # 样例数据说明
└── docs/                     # 文档
    ├── cli_usage.md          # CLI 使用文档
    ├── api.md                # API 接口文档
    └── architecture.md        # 系统架构文档
```

## 输出示例

### 场景1：检测到跨院重叠

```
$ npm run dev -- --patient-id P001 --drugs "立普妥:20mg×1次/日"

[检测结果] 患者 P001 在近30天内在其他医院已有相同成分药品记录：

  药品：阿托伐他汀钙片（成分名）
  跨院记录：
    • 市第一医院 | 就诊医院: 2026-05-20 | 剂量: 20mg×1次/日
    • 市第二医院 | 就诊医院: 2026-05-18 | 剂量: 20mg×1次/日

LLM建议话术：患者在近30天内在其他医院已有相同成分药品记录，建议与患者确认后调整处方。

医生决策：
  [1] 修改处方
  [2] 坚持原处方（需注明原因）
请输入选项：

## 输出示例

```
╔════════════════════════════════════════════════════════════╗
║          跨院药品重叠检测结果                                 ║
╠════════════════════════════════════════════════════════════╣
║ 患者ID: P12345                                              ║
║ 检测时间: 2025-05-25 10:30:00                               ║
╠════════════════════════════════════════════════════════════╣
║ 发现 2 条重叠记录：                                         ║
║                                                            ║
║ 1. 药品名称: 阿托伐他汀钙片 20mg                           ║
║    其他医院: 市立医院                                      ║
║    开方日期: 2025-05-20                                    ║
║    累计剂量: 20mg × 2次/日 × 5天 = 200mg                  ║
║                                                            ║
║ 2. 药品名称: 立普妥 20mg（与阿托伐他汀钙片为同一成分）       ║
║    其他医院: 第一医院                                      ║
║    开方日期: 2025-05-22                                    ║
║    累计剂量: 20mg × 1次/日 × 3天 = 60mg                   ║
╠════════════════════════════════════════════════════════════╣
║ LLM建议话术:                                                ║
║ "患者您好，我在处方中看到您近期在其他医院也开过相同成分的    ║
║ 药品，为避免重复用药，建议确认一下用药情况后调整处方。"    ║
╚════════════════════════════════════════════════════════════╝
```

## 适用岗位

- 门诊医生（每日多次，尤其门特/慢病开方时）
- 医保办（处方审核与申诉）
- 信息科（系统集成与维护）

## License

MIT License

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |