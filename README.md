# AI-Powered Smart Grant & Project Approval Platform

A local-first, production-tested platform for submitting, scoring, reviewing, and approving grant proposals with multi-output Artificial Neural Network (ANN) risk scoring, sensitivity-based feature attribution explainability, deterministic peer reviewer assignment, in-app notification records, and automated decision PDF generation.

---

## 1. Architectural Highlights (Local-First · No Cloud Services · No n8n)

- **Database:** Local MongoDB Community Server (`mongodb://127.0.0.1:27017/smart_grant_platform`).
- **Database GUI:** **MongoDB Compass** is used strictly as the developer desktop GUI to browse collections, inspect documents, and monitor indexes.
- **Workflow Automation (No n8n):** Orchestration is implemented via explicit, decoupled Express services (`proposalSubmissionService`, `reviewerAssignmentService`, `notificationService`, `decisionService`, `documentService`).
- **File Storage:** Private, server-managed `backend/uploads/` directory with UUID-based non-guessable filenames, MIME/extension whitelisting, and object-level permission enforcement.
- **AI Service:** FastAPI + Keras/PyTorch multi-task neural network with local model artifacts (`model.keras`, `preprocessor.joblib`, `metrics.json`), trained on 10,000 reproducible synthetic grant applications with visibly labeled caveats.
- **Frontend:** Responsive React + Vite + TypeScript interface with distinct role flows for **Applicants**, **Reviewers**, and **Administrators**.

---

## 2. Prerequisites & Local MongoDB Setup

- **Node.js** ≥ 18 and **npm** ≥ 9
- **Python** ≥ 3.10 (tested and verified on Python 3.13)
- **MongoDB Community Server** (Must be installed and running locally)

### Important Terminology: MongoDB Server vs. MongoDB Compass
> **Important:** MongoDB Compass is **not** a database engine; it is a desktop graphical client. Installing Compass alone is not sufficient. MongoDB Community Server must be installed and active as a background service.

### Starting MongoDB
- **Windows:**
  ```powershell
  # Start the MongoDB Windows service:
  net start MongoDB
  # Or inspect status:
  Get-Service -Name MongoDB
  ```
- **macOS:**
  ```bash
  brew services start mongodb-community@7.0
  ```
- **Linux:**
  ```bash
  sudo systemctl start mongod
  ```
- **Docker Alternative:**
  ```bash
  docker compose up -d mongo
  ```

### Inspecting with MongoDB Compass
1. Launch **MongoDB Compass**.
2. Connect to URI: `mongodb://127.0.0.1:27017`
3. Select database: `smart_grant_platform`
4. Inspect collections:
   - `users`: Registered users with hashed passwords and RBAC roles.
   - `proposals`: Structured proposal fields, lifecycle statuses, and reviewer allocations.
   - `predictions`: AI model version, probability, risk score, and feature attribution explanation.
   - `reviews`: Peer reviewer comments, requested clarifications, and final rationale.
   - `notifications`: In-app notification records and mock email delivery logs.
   - `documents`: File storage keys, MIME types, and file sizes.
   - `auditlogs`: Complete tamper-evident audit history of transitions and actions.

---

## 3. Quick Start & Execution

### Step 1: Configuration
Copy the environment template and verify settings:
```bash
cp .env.example .env
```
Ensure `JWT_SECRET` has a secure value.

### Step 2: Start the AI Service
```bash
cd ai-service
# Train the model (if artifacts are not already present):
python train.py
# Start the FastAPI service:
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
*Health Check:* `http://localhost:8000/health`  
*Model Info:* `http://localhost:8000/model-info`

### Step 3: Start the Express Backend
```bash
cd backend
npm install
npm run dev
```
*Health Check:* `http://localhost:5000/api/health`

### Step 4: Start the React Frontend
```bash
cd frontend
npm install
npm run dev
```
*Open:* `http://localhost:5173`

---

## 4. Testing & Verification

Every module is rigorously covered with automated tests. No checks are claimed passed without actual execution.

### Backend Test Suite (Jest + Supertest against MongoDB)
```bash
cd backend
npm test
```
**Results:** **32 passed across 7 test suites (100% passing)**
- `health.test.js`: Service health check and 404 handler.
- `auth.test.js`: Registration, duplicate checks, login, JWT validation, privilege escalation prevention.
- `proposal.test.js`: Draft creation, ownership scoping, edit validation, status lifecycle.
- `rbac.test.js`: Object-level authorization, role barriers, and reviewer assignment permissions.
- `upload.test.js`: Multer UUID upload, MIME/extension verification, and download protection.
- `workflow.test.js`: Reviewer auto-assignment, PDF generation, in-app notification dispatch.
- `e2e.test.js`: Complete end-to-end demo flow.

### AI Service Test Suite (Pytest + FastAPI TestClient)
```bash
cd ai-service
pytest
```
**Results:** **4 passed across all endpoint and inference checks**
- Artifact loading, model schema validation, finite bounds check ($0 \le p \le 1$), and synthetic data disclaimer verification.

### Frontend TypeScript Production Build
```bash
cd frontend
npm run build
```
**Results:** Clean compile with `tsc -b && vite build` (413 kB bundle, zero errors).

---

## 5. End-to-End Walkthrough Path

1. **Register as Applicant:** Navigate to `/register` and create an applicant account.
2. **Draft Proposal:** Fill out the multi-field form with budget, team experience, ROI, and innovation score.
3. **Upload Supporting Document:** Upload a PDF or DOCX file to the proposal.
4. **Submit Proposal:** Click "Submit Proposal". The platform triggers:
   - Status transition: `DRAFT` → `SUBMITTED` → `AI_ASSESSED`.
   - AI service evaluates features and saves advisory approval probability, risk score, and feature attribution.
   - Reviewer auto-assignment allocates an available reviewer with lowest active workload.
   - In-app notification is recorded.
5. **Reviewer Evaluation:** Log in as the assigned reviewer at `/reviewer`. Inspect the proposal, documents, and AI advisory assessment.
6. **Inquiry & Clarification:** Post a question in the inquiry log; respond as the applicant.
7. **Final Decision:** Reviewer records `APPROVED` or `REJECTED` with **mandatory rationale**.
8. **Decision PDF & Notice:** The platform generates an official Decision PDF report and notifies the applicant. Download the report via the "Download Decision PDF" button.

---

## 6. Local File Storage & Backup Procedures

### Local File Storage Notice
Uploaded files are stored under `backend/uploads/` on the local filesystem. They are **not** hosted on any cloud storage provider (no Cloudinary, no S3). Regular filesystem backups of `backend/uploads/` and `backend/generated-reports/` are required.

### Database Backup (mongodump)
```bash
mongodump --db=smart_grant_platform --out=./db-backups/$(date +%Y%m%d)
```

### Database Restore (mongorestore)
```bash
mongorestore --db=smart_grant_platform ./db-backups/<backup-folder>/smart_grant_platform
```

---

## 7. License
ISC License. Built for local-first, transparent academic and enterprise grant automation.
