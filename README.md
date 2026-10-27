# VestiAR — How to Run

---

## Option A — Frontend only (fastest, no installs needed beyond Node)

Everything works in demo mode without a database or backend.

```
cd frontend
npm run dev
```

Open http://localhost:5173

**What works:** Landing page, register/login (demo), body scan wizard, 3D avatar,
catalog (6 demo products), virtual try-on studio, fit analysis, wardrobe, wishlist,
outfit composer, QR scanner, profile & privacy settings.

---

## Option B — Full stack (frontend + Node API + Python AI + PostgreSQL)

### Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| Node.js | 18+ | `node -v` |
| npm | 9+ | `npm -v` |
| Python | 3.10+ | `python --version` |
| PostgreSQL | 14+ | `psql --version` |

---

### Step 1 — Database

```bash
# Create the database and user
psql -U postgres -c "CREATE DATABASE vestiar;"
psql -U postgres -c "CREATE USER vestiar WITH PASSWORD 'vestiar';"
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE vestiar TO vestiar;"

# Run the schema migration
psql -U vestiar -d vestiar -f database/migrations/001_initial.sql
```

---

### Step 2 — Node.js API (Terminal 1)

```bash
cd backend/api_service
npm install
npm run dev
```

Runs on http://localhost:3001
Health check: http://localhost:3001/health

---

### Step 3 — Python AI Service (Terminal 2)

**Windows:**
```bash
cd backend/ai_service
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Mac/Linux:**
```bash
cd backend/ai_service
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Runs on http://localhost:8000
Health check: http://localhost:8000/health

---

### Step 4 — Frontend (Terminal 3)

```bash
cd frontend
npm run dev
```

Open http://localhost:5173

---

## Option C — Docker Compose (all services at once)

Requires Docker Desktop.

```bash
cd infrastructure
docker compose up --build
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Node API | http://localhost:3001 |
| AI Service | http://localhost:8000 |
| PostgreSQL | localhost:5432 |

Stop everything:
```bash
docker compose down
```

Stop and delete database volume:
```bash
docker compose down -v
```

---

## Demo Login (no backend needed)

1. Go to http://localhost:5173/register
2. Enter any name, email, and password (8+ characters)
3. Check the consent box
4. Click **Create Account**

No real account is created — all data is stored in browser localStorage.

---

## Environment Variables

Copy the example file and edit as needed:

```bash
# Windows
copy .env.example .env

# Mac/Linux
cp .env.example .env
```

Key variables:

```env
# Frontend
VITE_API_URL=http://localhost:3001
VITE_AI_URL=http://localhost:8000

# Node API
PORT=3001
DATABASE_URL=postgresql://vestiar:vestiar@localhost:5432/vestiar
JWT_SECRET=change-this-to-a-long-random-string

# AI Service
RECONSTRUCTION_MODEL=parametric
TRYON_MODEL=demo
```

---

## Camera Permissions

The body scanner and QR scanner need camera access.

- **Chrome/Edge:** Allow when prompted, or visit `chrome://settings/content/camera`
- **Firefox:** Allow when prompted
- **Mobile:** Requires HTTPS — run `npm run dev -- --host` and open your local IP

If camera is blocked, click **Manual Capture** as a fallback.

---

## Project Structure

```
VestiAR/
├── frontend/                  # React 18 + TypeScript + Vite + R3F
│   └── src/
│       ├── components/
│       │   ├── avatar/        # 3D parametric avatar (Three.js / R3F)
│       │   ├── camera/        # Blue-grid body scanner
│       │   ├── catalog/       # Product cards
│       │   ├── tryon/         # Fit Intelligence panel
│       │   └── ui/            # Button, Card, Badge, Modal, Navbar
│       ├── lib/
│       │   ├── demoData.ts    # 6 seeded demo products
│       │   ├── fitScoring.ts  # Measurement-based fit calculator
│       │   └── poseAnalysis.ts
│       ├── pages/             # All route pages
│       ├── services/api.ts    # Axios API layer
│       ├── store/index.ts     # Zustand global state (persisted)
│       └── types/index.ts     # TypeScript types
├── backend/
│   ├── api_service/           # Node.js + Express (auth, catalog, body, tryon)
│   │   └── src/
│   │       ├── routes/        # auth, body, catalog, tryon, outfits, wardrobe
│   │       ├── middleware/    # JWT auth
│   │       └── db/            # PostgreSQL pool
│   └── ai_service/            # Python FastAPI (reconstruction, try-on)
│       └── main.py
├── database/
│   └── migrations/
│       └── 001_initial.sql    # Full schema
├── infrastructure/
│   └── docker-compose.yml
├── .env.example
└── README.md
```

---

## What requires the backend

| Feature | Needs |
|---------|-------|
| Real account persistence | Node API + PostgreSQL |
| Body profile saved to DB | Node API + PostgreSQL |
| AI try-on image generation | Python AI service + model |
| Multi-view reconstruction | Python AI service + model |
| Real merchant catalog | Node API + merchant API keys |

Everything else works in demo mode with localStorage only.

---

## Known Limitations

- Body measurements are estimated/parametric — not clinically accurate
- The 3D avatar uses geometric primitives — not a photorealistic mesh
- AI try-on image generation is a placeholder — connect OOTDiffusion or LaDI-VTON via `TRYON_MODEL`
- QR scanning uses simulated detection — add `jsQR` for real decoding
- Merchant catalog shows demo products only
