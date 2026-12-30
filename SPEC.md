# Sahi Taul (सही तौल) — Hackathon MVP Specification

## 1. Project Goal
Sahi Taul is a web portal that catches sugarcane under-weighing (*ghatauli*) at UP purchase centres using a mystery-shopper approach.
- Randomly selected farmers are privately asked to weigh their loaded trolley on an independent outside scale (*dharmkanta*) before going to the purchase centre.
- Every other farmer simply uploads their centre slip for a free empty-trolley (tare) weight check.
- A mystery weighing is paired only with the farmer slip that explicitly references its audit ID, for the same centre and trolley, within 180 minutes. A pending audit cannot be paired twice.
- A trolley may only submit slips to its assigned centre. Repeated tests from one trolley do not count as distinct farmers when calculating centre risk.
- All shortfall math is deterministic Python. This prototype locally extracts values from text-based demo slips; image/PDF OCR and AI complaint drafting are not enabled yet, so farmers must verify and enter unreadable values themselves.
- Farmer names are never shown on dashboards; use anonymous IDs (`FRM-101`).

## 2. Tech Stack (Keep Lightweight — Zero Heavy Native Binaries)
- **Backend:** Python, FastAPI, SQLite (`sqlalchemy`), Pydantic, `adaption` (Adaption Labs SDK).
- **Frontend:** React (Vite + TypeScript), Tailwind CSS, Recharts, Lucide Icons. (Optional: Leaflet map only if quick; otherwise clean centre cards + status table).
- **PDF Export:** Do NOT use WeasyPrint or ReportLab for Hindi PDFs. Render a clean print-formatted Hindi Complaint page in React and trigger `window.print()`.

## 3. Folder Structure
```text
sahi-taul/
├── SPEC.md
├── .env.example                 # ADAPTION_API_KEY, ADAPTION_MODEL, DEMO_MODE=false
├── backend/
│   ├── main.py                  # FastAPI app, CORS, static /uploads, routers
│   ├── database.py              # SQLite engine + SessionLocal
│   ├── models.py                # 4 tables: Centre, Trolley, Trip, Dossier
│   ├── schemas.py               # Pydantic models
│   ├── services/
│   │   ├── adaption_service.py  # Adaption Labs SDK wrapper + safe DEMO_MODE fallback
│   │   └── engine.py            # Shortfall math, tare drift check, status FSM, audit picker, duplicate SHA-256 check
│   └── seed.py                  # Seeds 4 UP centres (Bijnor, Moradabad, Baghpat, Muzaffarnagar) & 10 demo farmers/trolleys
└── frontend/
    └── src/
        ├── api.ts               # Fetch wrappers
        ├── i18n.ts              # Simple Hindi ('hi') & English ('en') dictionary
        ├── pages/
        │   ├── FarmerPortal.tsx     # Mobile-first slip upload & confirmation
        │   ├── GroupDashboard.tsx   # Centre status table, evidence modal, printable Hindi complaint
        │   └── JudgeSimulator.tsx   # Live demo: secretly make 1 centre cheat & stream slips
        └── App.tsx              # Top navbar switching the 3 tabs + Hi/En toggle
```

## Render Demo Deployment
- Create a Render Blueprint from the repository's `main` branch; `render.yaml` defines the Docker web service and PostgreSQL database.
- The web service builds the Vite frontend into the same image and serves it from FastAPI. `/api/health` is the configured health check.
- This configuration uses Render's free tiers for demonstration. The free Postgres database expires after 30 days, and uploaded slip files are temporary. Do not upload real farmer data; enable paid durable storage and add authentication before production use.