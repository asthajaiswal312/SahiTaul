# Sahi Taul (सही तौल)
### Fighting Sugarcane Under-Weighing Through Transparent, Evidence-Based Audits

Sahi Taul is a digital accountability platform designed to help sugarcane farmers detect and report **under-weighing (Ghatauli)** at sugarcane procurement centres in Uttar Pradesh.

The platform uses a mystery-audit mechanism, independent weighbridge verification, and deterministic discrepancy calculations to identify suspicious weighing practices and generate evidence-backed complaints.

## The Problem

Sugarcane farmers often depend on procurement centres for accurate weighing of their produce. Even small discrepancies in recorded weights can result in significant financial losses, while individual farmers may lack the evidence or resources needed to challenge incorrect measurements.

Traditional complaint mechanisms are often reactive and difficult to verify.

**Sahi Taul aims to make weighing discrepancies measurable, traceable, and easier to report.**

## Our Solution

Sahi Taul introduces a two-part verification system:

1. **Mystery Weighing Audits:** Selected farmers are privately instructed to weigh their loaded trolley at an independent weighbridge (Dharamkanta) before visiting the assigned procurement centre.
2. **Tare Weight Verification:** Other farmers can upload their procurement slips to verify the recorded empty-trolley weight against historical and expected values.

The system securely links mystery audits with corresponding procurement slips using audit IDs, centre identity, trolley identity, and time constraints.

## Key Features

- **Mystery Audit Mechanism:** Randomly selected farmers participate in independent pre-procurement weighing.
- **Slip Verification:** Farmers can submit procurement slips for automated weight discrepancy checks.
- **Deterministic Shortfall Detection:** Python-based calculations identify differences between independently measured and officially recorded weights.
- **Tare Weight Drift Detection:** Identifies suspicious changes in empty-trolley weight.
- **Centre Risk Monitoring:** Tracks suspicious patterns across procurement centres.
- **Duplicate Evidence Detection:** SHA-256 hashing helps identify duplicate submissions.
- **Anonymous Farmer Identity:** Farmer names are hidden from monitoring dashboards and replaced with anonymous IDs.
- **Evidence-Based Complaints:** Generates a printable Hindi complaint document using verified records.
- **Bilingual Interface:** Supports both Hindi and English.
- **Judge Simulator:** Demonstrates suspicious centre behaviour and streams sample procurement records for live evaluation.

## How It Works

1. A farmer registers or selects their assigned procurement centre and trolley.
2. Selected farmers receive a confidential mystery-audit assignment.
3. The farmer gets the loaded trolley weighed at an independent Dharamkanta.
4. Farmers upload their procurement slips through the mobile-friendly portal.
5. The system matches eligible audit records with corresponding slips.
6. The verification engine calculates discrepancies and checks for suspicious patterns.
7. Centre-level dashboards display risk indicators and supporting evidence.
8. A printable Hindi complaint can be generated using the available evidence.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Icons | Lucide React |
| Backend | Python, FastAPI |
| Database | SQLite, SQLAlchemy |
| Validation | Pydantic |
| AI Integration | Adaption Labs SDK |
| Deployment | Docker, Render |

## System Architecture

```text
              FARMER PORTAL
                    |
                    v
             Slip Submission
                    |
                    v
              FASTAPI BACKEND
                    |
          +---------+----------+
          |                    |
          v                    v
    AUDIT MATCHING       EVIDENCE VALIDATION
          |                    |
          +---------+----------+
                    |
                    v
             VERIFICATION ENGINE
                    |
          +---------+----------+
          |                    |
          v                    v
    SHORTFALL CHECK       TARE DRIFT CHECK
          |                    |
          +---------+----------+
                    |
                    v
              SQLITE DATABASE
                    |
                    v
             GROUP DASHBOARD
                    |
          +---------+----------+
          |                    |
          v                    v
      RISK MONITORING     COMPLAINT EXPORT
```

## Project Structure

```text
SahiTaul/
│
├── backend/
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── seed.py
│   │
│   └── services/
│       ├── adaption_service.py
│       └── engine.py
│
├── frontend/
│   └── src/
│       ├── api.ts
│       ├── i18n.ts
│       ├── App.tsx
│       │
│       └── pages/
│           ├── FarmerPortal.tsx
│           ├── GroupDashboard.tsx
│           └── JudgeSimulator.tsx
│
├── SPEC.md
├── requirements.txt
├── Dockerfile
├── render.yaml
└── .env.example
```

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/asthajaiswal312/SahiTaul.git
cd SahiTaul
```

### 2. Configure Environment Variables

Create a `.env` file using `.env.example` as a reference.

```env
ADAPTION_API_KEY=your_api_key
ADAPTION_MODEL=your_model
DEMO_MODE=true
```

Use demo mode when running without live AI credentials.

### 3. Start the Backend

```bash
python -m venv venv
```

Activate the environment:

**Windows**
```bash
venv\Scripts\activate
```

**Linux/macOS**
```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the FastAPI server:

```bash
uvicorn backend.main:app --reload
```

Backend API documentation:

```text
http://localhost:8000/docs
```

### 4. Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL provided by Vite in your browser.

## Demo Scenarios

The project includes a Judge Simulator to demonstrate how suspicious weighing practices can be detected.

The seeded demonstration environment includes:

- Four sample Uttar Pradesh procurement centres:
  - Bijnor
  - Moradabad
  - Baghpat
  - Muzaffarnagar
- Ten demo farmers and their associated trolleys.
- Simulated procurement activity.
- Mystery audit and slip-matching workflows.
- Centre-level evidence and risk monitoring.

## Deployment

Sahi Taul supports deployment through Render using a Blueprint configuration.

The repository includes:

- `Dockerfile` for containerized deployment.
- `render.yaml` for infrastructure configuration.
- FastAPI health-check endpoint at `/api/health`.

The frontend is built into the Docker image and served through the FastAPI application.

## Important Prototype Limitations

This is a hackathon MVP and not yet a production-ready public grievance platform.

- Slip extraction currently supports text-based demo slips.
- Image/PDF OCR is not enabled.
- Farmers must manually verify and enter unreadable values.
- AI-based complaint drafting is not enabled.
- The Render demonstration configuration uses temporary/free-tier storage.
- Production deployment requires authentication, durable file storage, and stronger data protection.

Real farmer information should not be uploaded to the demo deployment.

## Vision

Our vision is to create a transparent and accessible weighing-verification ecosystem where farmers can independently validate procurement records, identify discrepancies, and raise evidence-backed complaints.

**Sahi Taul — Because every kilogram matters.**

---

## Contributors

Built with the goal of making agricultural procurement more transparent, accountable, and farmer-friendly.

**Repository:** https://github.com/asthajaiswal312/SahiTaul
