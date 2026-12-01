# NeoHire

A full-stack recruitment platform built as a final-year Computer Science dissertation project. NeoHire combines semantic CV scoring using a publicly available LoRA-adapted transformer model (shashu2325/resume-job-matcher-lora, MIT Licence) with immediate, browser-based technical assessments. Code submissions are executed remotely via Judge0, and assessment integrity is maintained through webcam liveness detection running entirely on the client, with no third-party invigilation software required.

The live deployment is accessible at [neohire.me](https://neohire.me).

---

## Table of Contents

- [Key Features](#key-features)
- [Main Technologies Used](#main-technologies-used)
- [Local Installation](#local-installation)
  - [Frontend](#frontend)
  - [Backend](#backend)
  - [Environment Variables](#environment-variables)
- [Production Deployment](#production-deployment)
  - [Frontend (AWS Amplify)](#frontend-aws-amplify)
  - [Backend and ML Engine (EC2 + Docker)](#backend-and-ml-engine-ec2--docker)
  - [Note on Version Control](#note-on-version-control)

---

## Key Features

- **Hybrid CV Scoring:** CVs are scored against job descriptions using a combination of dense semantic matching (shashu2325/resume-job-matcher-lora — a third-party LoRA-adapted BGE-Large model, MIT Licence) and sparse lexical extraction (SpaCy with O\*NET skill taxonomy). The hybrid score is persisted against each application for recruiter review.
- **Sandboxed Code Execution:** Candidate assessment submissions are compiled and run via the Judge0 API against hidden test cases, supporting 28 languages. No untrusted code executes on the host server.
- **Browser-Based Proctoring:** The assessment environment monitors eye closure using TensorFlow.js FaceMesh (Eye Aspect Ratio) and detects tab switches. All biometric processing runs on the client GPU. No video is recorded or transmitted.
- **Recruiter Dashboard:** Employers can create job listings, define screening questions and required skills, manage a question library for assessments, and review candidates through a two-stage applicant pipeline (CV scoring stage and assessment results stage).
- **Role-Based Access Control:** Separate interfaces for Job Seekers and Job Posters, enforced via Firebase Auth and backend HttpOnly JWTs.
- **Shared Blogs Feed:** Both candidates and employers have access to a shared blogs feed for community content outside the active recruitment workflow.

---

## Main Technologies Used

**Frontend**
- React with TypeScript (Vite)
- Tailwind CSS
- TensorFlow.js + MediaPipe FaceMesh
- Firebase Authentication
- React Router

**Backend**
- FastAPI (Python)
- SQLAlchemy ORM
- Judge0 API (code execution)
- Postmark API (transactional email)
- AWS S3 (CV storage)

**Machine Learning**
- [`shashu2325/resume-job-matcher-lora`](https://huggingface.co/shashu2325/resume-job-matcher-lora) — LoRA-adapted BGE-Large model, used under MIT Licence
- SpaCy (lexical skill extraction)
- PyTorch + Sentence Transformers

**Database**
- PostgreSQL

**Deployment / DevOps**
- Docker + Docker Hub
- AWS EC2 (backend + ML engine)
- AWS Amplify (frontend)
- AWS Application Load Balancer + ACM (SSL)
- GitLab (primary version control) + GitHub (deployment mirror)

---

## Local Installation

### Prerequisites

- Node.js 18+
- Python 3.10+
- PostgreSQL running locally
- A `.env` file for both frontend and backend (see [Environment Variables](#environment-variables))

---

### Frontend

```bash
cd Front-End
npm install
npm run dev
```

The dev server starts at `http://localhost:3000` by default.

---

### Backend

Create and activate a virtual environment, then install dependencies:

```bash
cd Back-End
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Start the API server:

```bash
uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`.

---

### Running Tests

```bash
cd Back-End
pytest tests/test_api.py -v
```

The test suite uses an in-memory SQLite database with dependency injection overrides. No running server or live database is required.

---

### Environment Variables

Both the frontend and backend require `.env` files. Reference copies are provided as `.env.example` in each directory.

**Back-End/.env**

```env
DATABASE_URL=postgresql://user:password@localhost:5432/neohire
JWT_SECRET=your_jwt_secret
AWS_ACCESS_KEY=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=eu-west-2
S3_PROFILE_BUCKET_NAME=
RAPIDAPI_KEY=
POSTMARK_SERVER_TOKEN=
POSTMARK_FROM_EMAIL=noreply@yourdomain.com
FRONTEND_URL=http://localhost:5173
ENVIRONMENT=development
```

**Front-End/.env**

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
```

---

## Production Deployment

### Frontend (AWS Amplify)

The React frontend is deployed via AWS Amplify, which builds and serves the Vite application from the `Front-End` directory. Amplify is connected to the GitHub mirror repository (see note below). On each push to `main`, Amplify rebuilds and redeploys automatically.

Environment variables for the production build are configured directly in the Amplify Console under the app's environment settings.

---

### Backend and ML Engine (EC2 + Docker)

The FastAPI backend and ML scoring engine are containerised together and run on an AWS EC2 instance. The full AWS infrastructure is arranged as follows:

- **EC2 Instance:** Runs the Docker container serving the FastAPI app on port 8000. The instance configuration (AMI, instance type, security groups, IAM role, and startup script) is saved as a Launch Template in the AWS Console. If the instance ever needs to be recreated, launch a new one from the template rather than configuring from scratch.
- **AMI Snapshot:** A custom AMI was taken from the configured instance. This captures the installed Docker environment, NVIDIA toolkit setup, and any host-level configuration, so a replacement instance reaches a ready state faster than a clean base image would.
- **Application Load Balancer:** Sits in front of the EC2 instance. The ALB handles all inbound traffic on ports 80 and 443. Port 80 is configured with a redirect rule to HTTPS. Port 443 terminates SSL using an ACM-managed certificate and forwards requests to a target group containing the EC2 instance on port 8000.
- **Target Group:** Registered with the EC2 instance on port 8000. The ALB health check hits `/health` every 30 seconds to confirm the container is running before routing traffic.

To build and push a new image:

```bash
docker build -t your-dockerhub-username/neohire-backend:latest ./Back-End
docker push your-dockerhub-username/neohire-backend:latest
```

To pull and run on the EC2 instance:

```bash
docker pull your-dockerhub-username/neohire-backend:latest
docker compose up -d
```

> **Important:** Always build the image locally and push to Docker Hub. Building directly on the EC2 instance bypasses layer caching and significantly increases build time. The EC2 instance should only ever pull a pre-built image.

#### GPU Support

The `docker-compose.yaml` includes commented-out GPU configuration using the NVIDIA Container Toolkit. On a standard CPU instance (e.g. `t3.large`) transformer inference runs on CPU, which is functional but slow. If you deploy on a GPU-enabled instance such as `g4dn.xlarge`, uncomment the `deploy.resources` block in `docker-compose.yaml` and ensure the NVIDIA Container Toolkit is installed on the host. Inference speed for the CV scoring engine improves significantly with GPU access.

```yaml
deploy:
  resources:
    reservations:
      devices:
        - driver: nvidia
          count: all
          capabilities: [gpu]
```

---

### Note on Version Control

The primary repository for this project is hosted on the university's internal GitLab server. Because GitLab's network configuration blocks incoming webhook requests from external services, AWS Amplify and EC2-based deployment pipelines cannot be triggered directly from GitLab.

To work around this, the repository is mirrored to a private GitHub repository. Amplify and any EC2 deployment hooks are connected to the GitHub mirror rather than the GitLab origin. When changes are ready to deploy, push to both remotes:

```bash
git remote add github https://github.com/your-username/neohire.git
git push origin main      # GitLab (primary)
git push github main      # GitHub (deployment trigger)
```
