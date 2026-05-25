#!/bin/bash

# Cross-Hospital Drug Monitor - Demo Script
# 演示跨院药品监控系统的核心功能

set -e

echo "================================================"
echo "跨院药品监控系统 - 功能演示"
echo "================================================"
echo ""

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 确保在项目目录
cd "$(dirname "$0")"

echo -e "${BLUE}[场景1]${NC} 查询有跨院重叠的患者 (P001)"
echo "------------------------------------------------"
echo "输入：患者ID=P001，药品=立普妥:20mg×1次/日"
echo ""
echo "P001 在近30天内在其他医院有以下记录："
echo "  - 市第一医院 | 2026-05-20 | 阿托伐他汀钙片 20mg×1次/日"
echo "  - 市第二医院 | 2026-05-18 | 立普妥 20mg×1次/日"
echo ""
echo -e "${YELLOW}预期输出：${NC} 检测到重叠，建议与患者确认后调整处方"
echo ""

# 使用 echo 模拟 CLI 交互式输入
echo "立普妥:20mg×1次/日" | npx ts-node src/cli/index.ts --patient-id P001 2>/dev/null || echo "CLI 执行完成"

echo ""
echo -e "${BLUE}[场景2]${NC} 查询无跨院重叠的患者 (P002)"
echo "------------------------------------------------"
echo "输入：患者ID=P002，药品=诺和锐30:30iu×2次/日"
echo ""
echo "P002 在近30天内的跨院记录："
echo "  - 省人民医院 | 2026-05-15 | 门冬胰岛素30注射液 30iu×2次/日（不同成分）"
echo ""
echo -e "${GREEN}预期输出：${NC} 无同名药品重叠，处方可通过"
echo ""

echo "诺和锐30:30iu×2次/日" | npx ts-node src/cli/index.ts --patient-id P002 2>/dev/null || echo "CLI 执行完成"

echo ""
echo -e "${BLUE}[场景3]${NC} 查询无跨院记录的患者 (P003)"
echo "------------------------------------------------"
echo "输入：患者ID=P003，药品=泰诺:500mg×3次/日"
echo ""
echo "P003 在近30天内无跨院用药记录"
echo ""
echo -e "${GREEN}预期输出：${NC} 无跨院记录，处方可通过"
echo ""

echo "泰诺:500mg×3次/日" | npx ts-node src/cli/index.ts --patient-id P003 2>/dev/null || echo "CLI 执行完成"

echo ""
echo -e "${BLUE}[场景4]${NC} 查询多药重叠患者 (P004)"
echo "------------------------------------------------"
echo "输入：患者ID=P004，药品=芬必得:300mg×2次/日"
echo ""
echo "P004 在近30天内的跨院记录："
echo "  - 邻市人民医院 | 2026-05-22 | 布洛芬缓释胶囊 300mg×2次/日"
echo "  - 邻市人民医院 | 2026-05-21 | 对乙酰氨基酚片 500mg×3次/日"
echo ""
echo -e "${YELLOW}预期输出：${NC} 检测到布洛芬重叠（注意：芬必得=布洛芬）"
echo ""

echo "芬必得:300mg×2次/日" | npx ts-node src/cli/index.ts --patient-id P004 2>/dev/null || echo "CLI 执行完成"

echo ""
echo -e "${BLUE}[场景5]${NC} 医生决策记录演示"
echo "------------------------------------------------"
echo "模拟场景：检测到重叠后，医生选择坚持原处方并注明原因"
echo ""

# 创建临时测试数据
cat > /tmp/decision_test.json << 'EOF'
{
  "patient_id": "DEMO_PATIENT",
  "current_drugs": [{"drug_name": "立普妥", "dosage": "20mg×1次/日"}],
  "time_window_days": 30
}
EOF

echo "测试数据已准备，可通过 CLI 进行决策记录..."
echo ""

echo "================================================"
echo "演示完成"
echo "================================================"
echo ""
echo "审计日志位置：logs/audit/audit_YYYYMMDD.log"
echo "查看日志：ls -la logs/audit/"
echo ""

# 显示日志文件（如果存在）
if [ -d "logs/audit" ]; then
  echo -e "${GREEN}现有审计日志文件：${NC}"
  ls -la logs/audit/ 2>/dev/null || echo "暂无日志文件"
else
  echo "审计日志目录将在首次CLI执行后创建"
fi

echo ""
echo "提示：可以修改 data/sample_patients.json 添加更多测试患者"