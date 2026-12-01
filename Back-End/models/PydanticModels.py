"""
PydanticModels.py

This module was developed with the assistance of Google Gemini (generative AI),
in accordance with CO3201 guidelines. The AI-generated suggestions were reviewed,
debugged, and iteratively refined by the author, including:
- Scaffolding Pydantic BaseModel request and response schemas to match the
  SQLAlchemy models in Models.py
- Suggesting appropriate use of Optional, List, and Literal type constraints
  for input validation at API boundaries
- The field definitions, validation rules, and schema design were authored
  and verified by the author
"""

from typing import List, Literal, Optional

from pydantic import *

class UpdateBioRequest(BaseModel):
    email: str
    bio: str

class UpdateNameRequest(BaseModel):
    id: int
    name: str

class SignUpSchema(BaseModel):
    name: str
    email: EmailStr
    role: Literal["seeker", "poster"] = "seeker"

class SignInSchema(BaseModel):
    email: EmailStr

class ScreeningQuestionCreate(BaseModel):
    question_text: str
    expected_answer: bool


class JobCreateSchema(BaseModel):
    poster_id: int
    title: str
    description: str
    company_name: str
    location: str
    job_type: str
    assessment_duration: int = 60
    salary_range: str | None = None
    screening_questions: Optional[List[ScreeningQuestionCreate]] = []
    required_skills: List[str] = Field(
        default_factory=list
    )
    coding_question_ids: Optional[List[int]] = []
    
class ApplyJobSchema(BaseModel):
    seeker_id: int
    cv_id: int
    verified_skills: Optional[List[str]] = []


class CreatePostSchema(BaseModel):
    content: str
    attached_job_id: int | None = None
    image_url: str | None = None

class CreateCommentSchema(BaseModel):
    post_id: int
    content: str

class VoteCreate(BaseModel):
    dir: int


class StarterCodeCreate(BaseModel):
    language_id: int
    language_name: str
    code: str

class TestCaseCreate(BaseModel):
    input_data: str
    expected_output: str
    is_hidden: bool = True

class CodingQuestionCreate(BaseModel):
    title: str
    description: str
    difficulty: str = "Medium"
    topic: Optional[str] = None
    is_public: bool = True
    source: str = "custom"
    example: Optional[str] = None
    starter_codes: List[StarterCodeCreate]
    test_cases: List[TestCaseCreate]
    
class RunCodeSchema(BaseModel):
    token: str
    question_id: int
    language: str
    code: str
    last_submission: bool = False

class CustomRunSchema(BaseModel):
    token: str
    question_id: int
    language: str
    code: str
    custom_stdin: str = ""

class SaveCodeSchema(BaseModel):
    token: str
    submissions: list[dict]
    reason: str = "autosave"
    lock_reason: Optional[str] = None

class DecisionPayload(BaseModel):
    status: str
    custom_message: Optional[str] = ""