"""
Models.py

This module was developed with the assistance of Google Gemini (generative AI),
in accordance with CO3201 guidelines. The AI-generated suggestions were reviewed,
debugged, and iteratively refined by the author, including:
- Suggesting cascade="all, delete-orphan" on relationship definitions to prevent
  orphaned child records when parent rows are deleted
- Suggesting back_populates to establish bidirectional ORM relationships between models
- Advising on cascade delete strategies to maintain referential integrity across
  the Application, Assessment, Submission, and CV tables
- The table schema design, column choices, and data model architecture were
  defined by the author
"""

from sqlalchemy import Column, Float, Integer, String, Text, DateTime, ForeignKey, func, Boolean
from sqlalchemy.orm import relationship
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    user_bio = Column(String, nullable=True)
    profile_picture_url = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())
    role = Column("user_role",String , default="seeker")
    cvs = relationship("CV", back_populates="uploader", cascade="all, delete-orphan")
    jobs_posted = relationship("Job", back_populates="poster", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="seeker", cascade="all, delete-orphan")
    posts = relationship("Post", back_populates="author", cascade="all, delete-orphan")
    comments = relationship("Comment", back_populates="author", cascade="all, delete-orphan")
    custom_questions = relationship("CodingQuestion", back_populates="creator")


class CV(Base):
    __tablename__ = "cvs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    file_url = Column(String, nullable=False)
    filename = Column(String, nullable=False) 
    uploaded_at = Column(DateTime, default=func.now())
    is_active = Column(Boolean, default=True)
    uploader = relationship("User", back_populates="cvs")
    applications = relationship("Application", back_populates="cv", cascade="all, delete-orphan")
    verified_skills = relationship("CVSkill", back_populates="cv", cascade="all, delete-orphan")


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    location = Column(String, nullable=False)
    salary_range = Column(String, nullable=True)
    job_type = Column(String, nullable=False)
    created_at = Column(DateTime, default=func.now())
    company_name = Column(String, nullable=False) 
    is_active = Column(Boolean, default=True)
    is_deleted = Column(Boolean, default=False)
    poster_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    assessment_duration = Column(Integer, default=60, info="Total time in minutes allowed for the test")
    poster = relationship("User", back_populates="jobs_posted")
    applications = relationship("Application", back_populates="job", cascade="all, delete-orphan")
    screening_questions = relationship("ScreeningQuestion", back_populates="job", cascade="all, delete-orphan")
    post = relationship("Post", back_populates="job", cascade="all, delete-orphan", uselist=False)
    required_skills = relationship("JobSkill", back_populates="job", cascade="all, delete-orphan")
    coding_questions = relationship("JobQuestion", back_populates="job", cascade="all, delete-orphan")


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    seeker_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    cv_id = Column(Integer, ForeignKey("cvs.id", ondelete="CASCADE"), nullable=False)
    status = Column(String, default="pending")
    applied_at = Column(DateTime, default=func.now())
    hybrid_score = Column(Float, nullable=True)
    semantic_score = Column(Float, nullable=True)
    lexical_purity = Column(Float, nullable=True)
    raw_cosine = Column(Float, nullable=True)
    job = relationship("Job", back_populates="applications")
    seeker = relationship("User", back_populates="applications")
    cv = relationship("CV", back_populates="applications")
    assessment = relationship("Assessment", back_populates="application", uselist=False, cascade="all, delete-orphan")


class ScreeningQuestion(Base):
    __tablename__ = "screening_questions"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    question_text = Column(String, nullable=False)
    expected_answer = Column(Boolean, nullable=False) 
    job = relationship("Job", back_populates="screening_questions")
    
class JobSkill(Base):
    __tablename__ = "job_skills"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    skill_name = Column(String, nullable=False, index=True)
    job = relationship("Job", back_populates="required_skills")


class CVSkill(Base):
    __tablename__ = "cv_skills"

    id = Column(Integer, primary_key=True, index=True)
    cv_id = Column(Integer, ForeignKey("cvs.id", ondelete="CASCADE"), nullable=False)
    skill_name = Column(String, nullable=False, index=True)
    cv = relationship("CV", back_populates="verified_skills")


class Post(Base):
    __tablename__ = "posts"
    
    id = Column(Integer, primary_key=True, index=True)
    author_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    content = Column(String, nullable=False)
    created_at = Column(DateTime, default=func.now())
    image_url = Column(String, nullable=True)
    attached_job_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=True)
    author = relationship("User", back_populates="posts")
    comments = relationship("Comment", back_populates="post", cascade="all, delete-orphan")
    job = relationship("Job", back_populates="post")
    votes = relationship("PostVote", back_populates="post", cascade="all, delete-orphan")

class Comment(Base):
    __tablename__ = "comments"
    
    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
    author_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    content = Column(String, nullable=False)
    created_at = Column(DateTime, default=func.now())
    author = relationship("User", back_populates="comments")
    post = relationship("Post", back_populates="comments")
    votes = relationship("CommentVote", back_populates="comment", cascade="all, delete-orphan")


class PostVote(Base):
    __tablename__ = "post_votes"

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), primary_key=True)
    dir = Column(Integer) 
    post = relationship("Post", back_populates="votes")

class CommentVote(Base):
    __tablename__ = "comment_votes"
    
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    comment_id = Column(Integer, ForeignKey("comments.id", ondelete="CASCADE"), primary_key=True)
    dir = Column(Integer)
    comment = relationship("Comment", back_populates="votes")

class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(Integer, ForeignKey("applications.id", ondelete="CASCADE"), nullable=False, unique=True)
    secure_token = Column(String, unique=True, index=True, nullable=False)
    status = Column(String, default="pending")
    created_at = Column(DateTime, default=func.now())
    expires_at = Column(DateTime, nullable=False)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    coding_score = Column(Float, nullable=True)
    duration_minutes = Column(Integer, default=60)
    proctoring_flags = Column(Integer, default=0)
    lock_reason = Column(String, nullable=True)
    application = relationship("Application", back_populates="assessment")
    submissions = relationship("Submission", back_populates="assessment", cascade="all, delete-orphan")

class JobQuestion(Base):
    __tablename__ = "job_questions"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    question_id = Column(Integer, ForeignKey("coding_questions.id", ondelete="CASCADE"), nullable=False)
    job = relationship("Job", back_populates="coding_questions")
    question = relationship("CodingQuestion", back_populates="job_links")


class CodingQuestion(Base):
    __tablename__ = "coding_questions"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False, index=True)
    description = Column(Text, nullable=False)
    difficulty = Column(String, default="Medium")
    topic = Column(String, nullable=True)
    creator_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True) 
    is_public = Column(Boolean, default=True) 
    source = Column(String, default="custom") 
    example = Column(Text, nullable=True)
    creator = relationship("User", back_populates="custom_questions")
    job_links = relationship("JobQuestion", back_populates="question", cascade="all, delete-orphan")
    test_cases = relationship("TestCase", back_populates="question", cascade="all, delete-orphan")
    starter_codes = relationship("StarterCode", back_populates="question", cascade="all, delete-orphan")
    submissions = relationship("Submission", back_populates="question", cascade="all, delete-orphan")

class StarterCode(Base):
    __tablename__ = "starter_codes"

    id = Column(Integer, primary_key=True, index=True)
    question_id = Column(Integer, ForeignKey("coding_questions.id", ondelete="CASCADE"), nullable=False)
    language_id = Column(Integer, nullable=False) 
    language_name = Column(String, nullable=False) 
    code = Column(Text, nullable=False)
    question = relationship("CodingQuestion", back_populates="starter_codes")


class TestCase(Base):
    __tablename__ = "test_cases"

    id = Column(Integer, primary_key=True, index=True)
    question_id = Column(Integer, ForeignKey("coding_questions.id", ondelete="CASCADE"), nullable=False)
    input_data = Column(Text, nullable=False) 
    expected_output = Column(Text, nullable=False) 
    is_hidden = Column(Boolean, default=True)
    question = relationship("CodingQuestion", back_populates="test_cases")

class Submission(Base):
    __tablename__ = "submissions"

    id = Column(Integer, primary_key=True, index=True)
    assessment_id = Column(Integer, ForeignKey("assessments.id", ondelete="CASCADE"), nullable=False)
    question_id = Column(Integer, ForeignKey("coding_questions.id", ondelete="CASCADE"), nullable=False)
    language = Column(String, nullable=False)
    code = Column(Text, nullable=False)
    passed_count = Column(Integer, default=0)
    total_count = Column(Integer, default=0)
    submitted_at = Column(DateTime, default=func.now())
    is_final = Column(Boolean, default=False)
    assessment = relationship("Assessment", back_populates="submissions")
    question = relationship("CodingQuestion", back_populates="submissions")
    test_results = relationship("SubmissionTestResult", back_populates="submission", cascade="all, delete-orphan")

class SubmissionTestResult(Base):
    __tablename__ = "submission_test_results"

    id = Column(Integer, primary_key=True, index=True)
    submission_id = Column(Integer, ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False)
    test_case_id = Column(Integer, ForeignKey("test_cases.id", ondelete="CASCADE"), nullable=False)
    passed = Column(Boolean, nullable=False)
    status_text = Column(String, nullable=False)
    actual_output = Column(Text, nullable=True)
    submission = relationship("Submission", back_populates="test_results")
    test_case = relationship("TestCase")