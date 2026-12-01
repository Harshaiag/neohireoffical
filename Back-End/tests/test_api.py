"""
test_api.py

This test suite was developed with the assistance of Gemini AI,
in accordance with CO3201 guidelines. The AI-assisted scaffold was reviewed,
debugged, and iteratively refined by the author, including:
- Designing the in-memory SQLite isolation strategy using StaticPool and autouse fixtures
- Writing the dependency override pattern for get_db and get_current_user_id
- Identifying a missing test_user fixture on test_locked_assessment_access_rejected
- Structuring the test suite into logical sections (unit, business logic, mocking, security, integration)
- Verifying the proctoring lock cascade (assessment → application status) introduced in main.py
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from unittest.mock import MagicMock, patch
from datetime import datetime, timedelta, timezone
from sqlalchemy.pool import StaticPool
from main import app, get_db, get_current_user_id
from database import Base
from models.Models import *
from models.PydanticModels import *
import missc


SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}, poolclass=StaticPool
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()


def override_get_current_user_id():
    return 1

app.dependency_overrides[get_db] = override_get_db
app.dependency_overrides[get_current_user_id] = override_get_current_user_id

client = TestClient(app)


@pytest.fixture(scope="function", autouse=True)
def setup_teardown_db():
    # Fresh tables per test, dropped on teardown.
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)

@pytest.fixture
def test_user():
    db = TestingSessionLocal()
    user = User(id=1, name="Benjamin Franklin", email="benjamin@test.com", role="poster", user_bio="Inventor and Founding Father.")
    db.add(user)
    db.commit()
    db.close()
    return user


# 1. SANITY CHECK

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}


# 2. UNIT TESTS

def test_profile_retrieval(test_user):
    response = client.get("/profile?id=1")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Benjamin Franklin"
    assert data["role"] == "poster"

def test_update_name(test_user):
    response = client.put("/update-name", json={"id": 1, "name": "Ben Franklin"})
    assert response.status_code == 200

    db = TestingSessionLocal()
    updated_user = db.query(User).filter(User.id == 1).first()
    assert updated_user.name == "Ben Franklin"
    db.close()

def test_job_creation_with_skills_and_questions(test_user):
    payload = {
        "poster_id": 1,
        "title": "Senior AI Engineer",
        "company_name": "NeoHire Tech",
        "description": "Build cool AI stuff.",
        "location": "London",
        "job_type": "Full-Time",
        "salary_range": "£80k - £100k",
        "assessment_duration": 60,
        "required_skills": ["Python", "PyTorch"],
        "screening_questions": [
            {"question_text": "Do you have 5 years experience?", "expected_answer": True}
        ],
        "coding_question_ids": []
    }

    response = client.post("/create-job", json=payload)
    assert response.status_code == 200

    data = response.json()
    assert "job_id" in data
    assert data["skills_added"] == 2
    assert data["questions_added"] == 1


def test_job_deletion_active_assessment_guard(test_user):
    # Guard: cannot delete a job while an assessment is in progress.
    db = TestingSessionLocal()

    job = Job(id=1, title="Test Job", description="Test", location="UK", job_type="FT", company_name="Test", poster_id=1, is_active=True, is_deleted=False)
    app1 = Application(id=1, job_id=1, seeker_id=1, cv_id=1, status="pending")
    assessment = Assessment(id=1, application_id=1, secure_token="token123", status="in_progress", expires_at=datetime.now(timezone.utc) + timedelta(days=1))

    db.add_all([job, app1, assessment])
    db.commit()
    db.close()

    response = client.delete("/jobs/1")
    assert response.status_code == 400
    assert "Cannot delete this job" in response.json()["detail"]

def test_assessment_validation_expired_link():
    # Guard: expired assessment tokens return 400.
    db = TestingSessionLocal()

    job = Job(id=1, title="Expired Job", description="Test", location="UK", job_type="FT", company_name="Test", poster_id=1)
    app1 = Application(id=1, job_id=1, seeker_id=1, cv_id=1, status="pending")
    expired_time = datetime.now(timezone.utc) - timedelta(days=1)
    assessment = Assessment(id=1, application_id=1, secure_token="expired_token", status="pending", expires_at=expired_time)

    db.add_all([job, app1, assessment])
    db.commit()
    db.close()

    response = client.get("/assessment/validate/expired_token")
    assert response.status_code == 400
    assert response.json()["detail"] == "This assessment link has expired."

def test_calculate_and_save_coding_score():
    # Validates scoring math: Q1 passes 2/2, Q2 passes 1/2 → total 3/4 = 75.0%.
    db = TestingSessionLocal()

    app1 = Application(id=1, job_id=1, seeker_id=1, cv_id=1, status="pending")
    assmnt = Assessment(id=1, application_id=1, secure_token="abc", status="in_progress", duration_minutes=60, expires_at=datetime.now(timezone.utc) + timedelta(days=2))
    db.add_all([app1, assmnt])
    db.commit()

    sub1 = Submission(assessment_id=1, question_id=1, passed_count=2, total_count=2, language="python", code="print(1)", is_final=True)
    sub2 = Submission(assessment_id=1, question_id=2, passed_count=1, total_count=2, language="python", code="print(2)", is_final=True)
    db.add_all([sub1, sub2])
    db.commit()

    missc.calculate_and_save_coding_score(1, db)

    updated_assmnt = db.query(Assessment).filter(Assessment.id == 1).first()
    assert updated_assmnt.coding_score == 75.0
    assert updated_assmnt.status == "completed"
    assert updated_assmnt.application.status == "assessment_completed"

    db.close()


@patch("main.s3_client.put_object")
def test_cv_upload_mocked_s3(mock_s3_put, test_user):
    # Uploads a fake PDF and verifies S3 is called and the CV row is persisted.
    fake_pdf = b"%PDF-1.4 fake pdf content"

    response = client.post(
        "/upload-cv",
        data={"user_id": 1},
        files={"file": ("test_resume.pdf", fake_pdf, "application/pdf")}
    )

    assert response.status_code == 200
    assert mock_s3_put.called

    db = TestingSessionLocal()
    saved_cv = db.query(CV).filter(CV.user_id == 1).first()
    assert saved_cv is not None
    assert saved_cv.filename == "test_resume.pdf"
    assert "amazonaws.com" in saved_cv.file_url
    db.close()

@patch("missc.requests.post")
def test_send_postmark_task(mock_post):
    # Verifies the assessment email payload is built correctly without hitting Postmark.
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_post.return_value = mock_response

    missc.send_postmark_task(
        candidate_email="test@neohire.com",
        candidate_name="John Adams",
        job_title="Software Engineer",
        secure_token="token-123"
    )

    mock_post.assert_called_once()
    called_kwargs = mock_post.call_args.kwargs
    assert called_kwargs["json"]["To"] == "test@neohire.com"
    assert "Software Engineer" in called_kwargs["json"]["Subject"]
    assert "token-123" in called_kwargs["json"]["HtmlBody"]


@patch("missc.requests.post")
def test_send_decision_email_rejection(mock_post):
    # Verifies rejection email HTML includes the status and custom message.
    mock_post.return_value.status_code = 200

    missc.send_decision_email(
        to_email="test@neohire.com",
        candidate_name="John Adams",
        job_title="Data Scientist",
        status="rejected",
        custom_message="We need more Python experience."
    )

    called_kwargs = mock_post.call_args.kwargs
    html_body = called_kwargs["json"]["HtmlBody"]
    assert "Unfortunately, we have decided to move forward" in html_body
    assert "We need more Python experience." in html_body


def test_duplicate_email_signup_returns_400(test_user):
    # Validates that duplicate email signup returns 400, not a swallowed 500.
    response = client.post("/signup", json={
        "name": "Imposter",
        "email": "benjamin@test.com",
        "role": "seeker"
    })
    assert response.status_code == 400
    assert "already registered" in response.json()["detail"]


def test_role_injection_blocked():
    # Validates Pydantic Literal['seeker', 'poster'] rejects invalid roles.
    response = client.post("/signup", json={
        "name": "Hacker",
        "email": "hacker@test.com",
        "role": "admin"
    })
    assert response.status_code == 422


def test_locked_assessment_access_rejected(test_user):
    # Validates that a locked assessment returns 403 and cannot be re-accessed.
    db = TestingSessionLocal()
    job = Job(id=1, title="Test Job", description="Test", location="UK", job_type="FT", company_name="Test", poster_id=1)
    app1 = Application(id=1, job_id=1, seeker_id=1, cv_id=1, status="assessment_locked")
    assessment = Assessment(
        id=1, application_id=1, secure_token="locked_token",
        status="locked", expires_at=datetime.now(timezone.utc) + timedelta(days=1)
    )
    db.add_all([job, app1, assessment])
    db.commit()
    db.close()

    response = client.get("/assessment/validate/locked_token")
    assert response.status_code == 403
    assert "locked" in response.json()["detail"]


def test_proctoring_lock_updates_application_status(test_user):
    # Validates that a proctoring lock cascades: assessment → 'locked', application → 'assessment_locked'.
    db = TestingSessionLocal()
    job = Job(id=1, title="Test Job", description="Test", location="UK", job_type="FT", company_name="Test", poster_id=1)
    app1 = Application(id=1, job_id=1, seeker_id=1, cv_id=1, status="pending")
    assessment = Assessment(
        id=1, application_id=1, secure_token="proctored_token",
        status="in_progress", expires_at=datetime.now(timezone.utc) + timedelta(days=1)
    )
    db.add_all([job, app1, assessment])
    db.commit()
    db.close()

    response = client.post("/assessment/save", json={
        "token": "proctored_token",
        "submissions": [],
        "reason": "proctoring_lock",
        "lock_reason": "tab_switch_limit_exceeded"
    })
    assert response.status_code == 200

    db = TestingSessionLocal()
    updated_assessment = db.query(Assessment).filter(Assessment.id == 1).first()
    updated_app = db.query(Application).filter(Application.id == 1).first()
    assert updated_assessment.status == "locked"
    assert updated_assessment.lock_reason == "tab_switch_limit_exceeded"
    assert updated_app.status == "assessment_locked"
    db.close()


# SYSTEM INTEGRATION TEST

@patch("main.cvextractor.get_text_from_pdf_bytes")
@patch("main.cvscorer.calculate_match_score")
@patch("main.requests.get")
@patch("main.BackgroundTasks.add_task")
def test_full_application_ai_integration_pipeline(
    mock_bg_task,
    mock_s3_get,
    mock_cvscorer,
    mock_cvextractor,
    test_user
):
    # Trying to simulate the full apply pipeline: S3 fetch → CV extraction → AI scoring → DB persistence → email queue.
    db = TestingSessionLocal()

    job = Job(id=1, title="Data Engineer", description="Need Python and SQL.", location="London", job_type="Full-Time", company_name="NeoHire", poster_id=1, is_active=True, is_deleted=False)
    cv = CV(id=1, user_id=1, file_url="https://fake-s3-url.com/cv.pdf", filename="resume.pdf", is_active=True)
    db.add_all([job, cv])
    db.commit()
    db.close()

    mock_s3_get.return_value.status_code = 200
    mock_s3_get.return_value.content = b"fake pdf bytes"
    mock_cvextractor.return_value = "I am a Data Engineer skilled in Python and SQL."
    mock_cvscorer.return_value = {
        "hybrid_score": 88.5,
        "semantic_score": 90.0,
        "lexical_purity": 85.0,
        "raw_cosine": 0.6543,
        "matched_skills": ["Python", "SQL"],
        "missing_skills": []
    }

    payload = {
        "seeker_id": 1,
        "cv_id": 1,
        "verified_skills": ["Python", "SQL"]
    }
    response = client.post("/apply/1", json=payload)

    assert response.status_code == 200
    data = response.json()
    assert data["scores"]["hybrid_score"] == 88.5
    assert "Python" in data["matched_skills"]

    db = TestingSessionLocal()
    application = db.query(Application).filter(Application.seeker_id == 1).first()
    assert application is not None
    assert application.hybrid_score == 88.5
    assert application.status == "pending"

    assessment = db.query(Assessment).filter(Assessment.application_id == application.id).first()
    assert assessment is not None

    mock_bg_task.assert_called()
    db.close()
