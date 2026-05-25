# Cross-Hospital Drug Overlap Monitor

## Project Overview

Cross-Hospital Drug Overlap Monitor is a prescription safety assistant for outpatient doctors. When a doctor prescribes medication at the workstation, the system automatically queries the regional EHR sharing platform to retrieve records of similar medications prescribed to the patient at other hospitals within the last 30 days, and generates patient communication scripts to help doctors ensure medication safety while improving communication efficiency.

## Core Features

- **Real-time Cross-Hospital Query**: Connects to the regional EHR sharing platform to query patient's medication history at other hospitals
- **Ingredient Triangle Mapping**: Supports standardized mapping and equivalence judgment between brand name ↔ ingredient name ↔ ATC code
- **Dosage Accumulation Detection**: Calculates cumulative dosage of medications containing the same ingredient within a time window to determine if safety thresholds are exceeded
- **LLM Script Generation**: Automatically generates patient communication suggestions to reduce doctor-patient communication costs
- **Audit Log**: Records each query and doctor's decision for prescription review and internal audit

## Tech Stack

- **Main Program**: Node.js / TypeScript
- **LLM Microservice**: Python / FastAPI (optional)

## Project Structure

```
cross-hospital-drug-monitor/
├── src/
│   ├── data/           # Data collection module
│   │   ├── ehr_client.ts      # EHR interface adapter
│   │   ├── drug_normalizer.ts # Drug ingredient standardization
│   │   └── parser.ts         # Input parsing and validation
│   ├── engine/         # Business rule engine
│   │   ├── overlap_detector.ts   # Overlap detection state machine
│   │   ├── dosage_calculator.ts   # Dosage accumulation calculation
│   │   ├── llm_gateway.ts        # LLM script generation gateway
│   │   └── ingredient_matcher.ts # Ingredient matching DSL
│   ├── output/         # Output module
│   │   ├── popup_renderer.ts # CLI popup rendering
│   │   └── audit_logger.ts   # Audit log recording
│   ├── cli/            # CLI entry point
│   └── config/         # Configuration management
├── test/               # Unit tests
├── data/               # Sample data
└── docs/               # Documentation
```

## Installation

```bash
# Clone the project
git clone <project-url>
cd cross-hospital-drug-monitor

# Install dependencies
npm install

# Build the project
npm run build
```

## Quick Start

```bash
# 1. Configure environment variables
cp .env.example .env

# 2. View help
npm run dev -- --help

# 3. Run demo script
bash demo.sh

# 4. Query patient cross-hospital medication records (CLI interactive mode)
npm run dev

# 5. Query patient cross-hospital medication records (command line argument mode)
npm run dev -- --patient-id P001 --drugs "Lipitor:20mg×1/day"
```

## Configuration

Configure via `.env` file or environment variables:

```bash
# Copy example configuration
cp .env.example .env

# Edit .env
nano .env
```

| Variable | Description | Default |
|------|------|--------|
| `EHR_API_URL` | Regional EHR platform API address | `http://localhost:8080/ehr` |
| `EHR_TIMEOUT_MS` | EHR query timeout (milliseconds) | `5000` |
| `EHR_API_TOKEN` | EHR platform authentication token | `your_token_here` |
| `MOCK_EHR` | Whether to use mock EHR data (for testing) | `true` |
| `MOCK_LLM` | Whether to use mock LLM scripts (for testing) | `true` |
| `LOG_DIR` | Audit log directory | `./logs` |
| `LOG_MAX_SIZE_BYTES` | Maximum log file size (bytes) | `5242880` (5MB) |
| `COLOR_ENABLED` | Whether to enable colored output | `true` |

## Project Structure

```
cross-hospital-drug-monitor/
├── .env.example              # Environment variable example
├── .eslintrc.json            # ESLint configuration
├── .gitignore                # Git ignore file
├── .prettierrc               # Prettier configuration
├── package.json              # Project configuration
├── tsconfig.json             # TypeScript configuration
├── jest.config.js            # Jest test configuration
├── README.md                 # This file
├── buymeacoffee.png          # Donation image
├── demo.sh                   # Demo script
├── src/
│   ├── cli/
│   │   └── index.ts          # CLI entry point
│   ├── config/
│   │   └── index.ts          # Configuration management
│   ├── data/
│   │   ├── ehr_client.ts     # EHR interface adapter (Mock/Real)
│   │   ├── drug_normalizer.ts # Drug ingredient standardization
│   │   └── parser.ts         # Input parsing and validation
│   ├── engine/
│   │   ├── overlap_detector.ts   # Overlap detection state machine
│   │   ├── dosage_calculator.ts   # Dosage accumulation calculation
│   │   ├── llm_gateway.ts        # LLM script generation gateway
│   │   └── ingredient_matcher.ts # Ingredient matching DSL
│   ├── errors/
│   │   └── index.ts          # Unified error handling
│   └── output/
│       ├── popup_renderer.ts # CLI popup rendering
│       └── audit_logger.ts   # Audit log recording
├── test/                     # Test files
│   ├── *.test.ts             # Unit tests
│   └── e2e/                  # End-to-end tests
├── data/                     # Sample data
│   ├── sample_patients.json  # Sample patient data
│   ├── sample_drugs.json     # Drug ingredient mapping table
│   ├── sample_ehr_response.json # EHR response example
│   └── README.md             # Sample data documentation
└── docs/                     # Documentation
    ├── cli_usage.md          # CLI usage documentation
    ├── api.md                # API documentation
    └── architecture.md       # System architecture documentation
```

## Output Examples

### Scenario 1: Cross-Hospital Overlap Detected

```
$ npm run dev -- --patient-id P001 --drugs "Lipitor:20mg×1/day"

[Detection Result] Patient P001 has records of medications with the same ingredient at other hospitals within the last 30 days:

  Medication: Atorvastatin Calcium Tablets (ingredient name)
  Cross-hospital records:
    • City First Hospital | Visit date: 2026-05-20 | Dosage: 20mg×1/day
    • City Second Hospital | Visit date: 2026-05-18 | Dosage: 20mg×1/day

LLM suggested script: The patient has records of medications with the same ingredient at other hospitals within the last 30 days. It is recommended to confirm with the patient and adjust the prescription.

Doctor's decision:
  [1] Modify prescription
  [2] Maintain original prescription (reason required)
Please enter option:

## Output Example

```
╔════════════════════════════════════════════════════════════╗
║          Cross-Hospital Drug Overlap Detection Result      ║
╠════════════════════════════════════════════════════════════╣
║ Patient ID: P12345                                        ║
║ Detection time: 2025-05-25 10:30:00                       ║
╠════════════════════════════════════════════════════════════╣
║ Found 2 overlap records:                                  ║
║                                                            ║
║ 1. Medication: Atorvastatin Calcium Tablets 20mg          ║
║    Other hospital: Municipal Hospital                      ║
║    Prescription date: 2025-05-20                          ║
║    Cumulative dosage: 20mg × 2/day × 5 days = 200mg     ║
║                                                            ║
║ 2. Medication: Lipitor 20mg (same ingredient as           ║
║    Atorvastatin Calcium Tablets)                          ║
║    Other hospital: First Hospital                         ║
║    Prescription date: 2025-05-22                          ║
║    Cumulative dosage: 20mg × 1/day × 3 days = 60mg       ║
╠════════════════════════════════════════════════════════════╣
║ LLM suggested script:                                      ║
║ "Hello, I noticed you have been prescribed medications    ║
║ with the same ingredient at other hospitals recently.     ║
║ To avoid duplicate medication, please confirm your         ║
║ medication history before adjusting your prescription."   ║
╚════════════════════════════════════════════════════════════╝
```

## Applicable Roles

- Outpatient doctors (multiple times daily, especially for specialty/chronic disease prescriptions)
- Medical insurance office (prescription review and appeals)
- IT department (system integration and maintenance)

## License

MIT License