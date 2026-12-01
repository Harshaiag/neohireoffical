"""
main.py

This module was developed with the assistance of Google Gemini (generative AI),
in accordance with CO3201 guidelines. The AI-generated suggestions were reviewed,
debugged, and iteratively refined by the author, including:
- Formatting and structuring FastAPI endpoint definitions
- Suggesting the is_prod flag to toggle SameSite/Secure cookie attributes between
  development and production without manual changes
- Fixing the upload-avatar endpoint
- Suggesting the get_current_user_id dependency pattern for extracting user identity from JWT
- Suggesting the soft-delete pattern for CVs and job listings
- Post and comment vote endpoint logic
- Refining the CV extract, CV score/apply, assessment validate, assessment run,
  assessment test execution, and assessment save endpoints
- Suggesting the inclusion of CV hybrid scores in the Stage II applicant response
- All business logic, data model decisions, and security design were authored by the author
"""

from datetime import datetime, timedelta, timezone
import time
import boto3
import uuid
from fastapi.params import Query
from fastapi import BackgroundTasks, FastAPI, Depends, File, Form, UploadFile
import requests
from models.PydanticModels import *
from fastapi import Response
from fastapi import Request, HTTPException
import os
from jwtsign import *
from models.Models import *
from sqlalchemy.orm import Session
from database import engine, Base, SessionLocal
from fastapi.middleware.cors import CORSMiddleware
from fastapi.concurrency import run_in_threadpool
from contextlib import asynccontextmanager
import cvextractor, cvscorer, missc


Base.metadata.create_all(bind=engine)

MAX_IMAGE_SIZE = 5 * 1024 * 1024  
MAX_CV_SIZE = 10 * 1024 * 1024
RUN_COOLDOWNS = {}

s3_client = boto3.client(
    's3',
    aws_access_key_id=os.getenv("AWS_ACCESS_KEY"),
    aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
    region_name=os.getenv("AWS_REGION")
)

is_prod = os.getenv("ENVIRONMENT") == "production"

COOKIE_SETTINGS = {
    "httponly": True,
    "samesite": "none" if is_prod else "lax",
    "secure": is_prod,
    "path": "/"
}

# Runs once at server startup to load all AI models into memory.
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("Server starting... Loading massive NLP models into memory. Please wait...")
    start_load = time.perf_counter()
    
    cvextractor.load_ai_models()
    
    cvscorer.load_scoring_models()
    
    print(f"All AI Models loaded successfully in {time.perf_counter() - start_load:.2f} seconds!")
    yield
    print("Server shutting down. Releasing memory.")
    
app = FastAPI(
    title="NeoHire API",
    lifespan=lifespan,
    docs_url=None if is_prod else "/docs",
    redoc_url=None if is_prod else "/redoc",
    openapi_url=None if is_prod else "/openapi.json"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_URL")],  
    allow_credentials=True,                   
    allow_methods=["*"],
    allow_headers=["*"],
)

# Sign In and Sign Up endpoints

@app.post("/", tags=["auth"])
@app.post("/signup", tags=["auth"])
def sign_up(request: SignUpSchema, db: Session = Depends(get_db)):
    return signup(db, request.name, request.email, request.role)


@app.post("/signin")
def sign_in(response: Response, request: SignInSchema, db: Session = Depends(get_db)):
    (token, id, role) = signin(db, request.email)
    
    response.set_cookie(
        key="token",
        value=token,
        max_age=86400,
        **COOKIE_SETTINGS 
    )

    return {"role": role}


@app.get("/health")
def health_check():
    return {"status": "healthy"}

@app.get("/authtest")
def authtest(request: Request):
    token = request.cookies.get("token")
    if not token:
        return {"valid": False}
    try:
        decoded_token = decode(token)
        role = decoded_token.get("role")
        return {"valid": True, "user_role": role}
    except Exception:
        return {"valid": False}


@app.post("/logout")
def logout(response: Response):

    response.delete_cookie(
        key="token",
        **COOKIE_SETTINGS
    )

    return {"success": True, "message": "Logged out successfully"}


def get_current_user_id(request: Request):
    token = request.cookies.get("token")
    if not token:
        raise HTTPException(status_code=401, detail="No token found")
    try:
        payload = decode(token)
        return payload.get("user_id")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")

@app.get("/get-username", tags=["auth"])
def get_username( user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return {"name": user.name}


@app.get("/get-userid", tags=["auth"])
def get_user_id(user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {"id": user.id}

@app.get("/get-email", tags=["auth"])
def get_email(user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {"email": user.email}


@app.get("/profile", tags=["profile"])
def get_profile(id: int = Query(...), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "user_bio": user.user_bio,
        "role": user.role,
        "avatar_url": user.profile_picture_url
    }

@app.get("/get-avatar-url", tags=["profile"])
def get_avatar_url(user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return {
        "url": user.profile_picture_url
    }
@app.post("/upload-avatar")
async def upload_avatar(
    id: str = Form(...),
    avatar: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.id == int(id)).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if not avatar.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    contents = await avatar.read()

    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 5MB)")
    
    file_extension = avatar.filename.split(".")[-1]
    s3_key = f"avatars/user_{id}_{uuid.uuid4()}.{file_extension}"

    try:
        S3_BUCKET_NAME = os.getenv("S3_PROFILE_BUCKET_NAME")
        if not user.profile_picture_url:
            s3_client.put_object(
            Bucket=S3_BUCKET_NAME,
            Key=s3_key,
            Body=contents,
            ContentType=avatar.content_type,
        )
        
        else:
            old_s3_key = user.profile_picture_url.split(f"https://{S3_BUCKET_NAME}.s3.")[1].split(".amazonaws.com/")[1]
            s3_client.delete_object(Bucket=S3_BUCKET_NAME, Key=old_s3_key)
            s3_client.put_object(
                Bucket=S3_BUCKET_NAME,
                Key=s3_key,
                Body=contents,
                ContentType=avatar.content_type,
            )

        region = os.getenv("AWS_REGION")
        s3_url = f"https://{S3_BUCKET_NAME}.s3.{region}.amazonaws.com/{s3_key}"
        user.profile_picture_url = s3_url
        db.commit()
        db.refresh(user)
        return {"success": True, "avatar_url": s3_url}
    
    except Exception as e:
        print(f"Error uploading to S3: {e}")
        raise HTTPException(status_code=500, detail="Failed to upload image to storage")


@app.put("/update-bio", response_model=None)
def update_bio(request: UpdateBioRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == request.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.user_bio = request.bio
    db.commit()
    db.refresh(user)
    
    return {"success": True, "user_bio": user.user_bio}

@app.put("/update-name", response_model=None)
def update_name(request: UpdateNameRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == request.id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.name = request.name
    db.commit()
    db.refresh(user)
    
    return {"success": True, "name": user.name}


# CV Management Endpoints

@app.post("/upload-cv")
async def upload_cv(
    user_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are allowed.")

    contents = await file.read()
    if len(contents) > MAX_CV_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    s3_key = f"cvs/user_{user_id}_{uuid.uuid4()}.pdf"

    try:
        S3_BUCKET_NAME = os.getenv("S3_PROFILE_BUCKET_NAME")

        s3_client.put_object(
            Bucket=S3_BUCKET_NAME,
            Key=s3_key,
            Body=contents,
            ContentType="application/pdf",
        )

        region = os.getenv("AWS_REGION")
        s3_url = f"https://{S3_BUCKET_NAME}.s3.{region}.amazonaws.com/{s3_key}"


        new_cv = CV(
            user_id=user.id,
            file_url=s3_url,
            filename=file.filename
        )
        db.add(new_cv)
        db.commit()
        db.refresh(new_cv) 
        return {
            "success": True, 
            "cv_id": new_cv.id, 
            "cv_url": s3_url,
            "message": "CV uploaded successfully"
        }

    except Exception as e:
        print(f"Error uploading CV: {e}")
        raise HTTPException(status_code=500, detail="Failed to upload CV")
    


@app.get("/my-cvs")
def get_my_cvs(user_id: int = Query(...), db: Session = Depends(get_db)):
    cvs = db.query(CV).filter(CV.user_id == user_id, CV.is_active == True).order_by(CV.uploaded_at.desc()).all()
    
    return [
        {
            "id": cv.id,
            "filename": cv.filename, 
            "file_url": cv.file_url, 
            "uploaded_at": cv.uploaded_at
        } 
        for cv in cvs
    ]

@app.delete("/delete-cv/{cv_id}")
def delete_cv(cv_id: int, user_id: int = Query(...), db: Session = Depends(get_db)):
    cv = db.query(CV).filter(CV.id == cv_id, CV.user_id == user_id).first()
    
    if not cv:
        raise HTTPException(status_code=404, detail="CV not found or access denied")

    if not cv.is_active:
        raise HTTPException(status_code=404, detail="CV is already inactive or deleted")

    cv.is_active = False
    db.commit()
    
    return {"success": True, "message": "CV deleted successfully"}


# Job Posting Endpoints

@app.post("/create-job")
def create_job(job: JobCreateSchema, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == job.poster_id).first()
    if not user:
         raise HTTPException(status_code=404, detail="User not found")

    try:
        new_job = Job(
            poster_id=job.poster_id,
            title=job.title,
            description=job.description,
            company_name=job.company_name,
            location=job.location,
            job_type=job.job_type,
            assessment_duration=job.assessment_duration,
            salary_range=job.salary_range,
            is_active=False
        )
        
        db.add(new_job)
        db.flush() 

        if job.screening_questions and len(job.screening_questions) > 0:
            questions_to_add = []
            for q in job.screening_questions:
                new_question = ScreeningQuestion(
                    job_id=new_job.id,
                    question_text=q.question_text,
                    expected_answer=q.expected_answer
                )
                questions_to_add.append(new_question)
            db.add_all(questions_to_add)

        if job.required_skills and len(job.required_skills) > 0:
            skills_to_add = []
            for skill_name in job.required_skills:
                new_skill = JobSkill(
                    job_id=new_job.id,
                    skill_name=skill_name
                )
                skills_to_add.append(new_skill)
            db.add_all(skills_to_add)

        if job.coding_question_ids and len(job.coding_question_ids) > 0:
            coding_questions_to_add = []
            for q_id in job.coding_question_ids:
                new_coding_link = JobQuestion(
                    job_id=new_job.id,
                    question_id=q_id
                )
                coding_questions_to_add.append(new_coding_link)
            db.add_all(coding_questions_to_add)

        db.commit()
        db.refresh(new_job)

        return {
            "message": "Job, screening questions, skills, and coding assessments created successfully. Please review the job details and activate it when ready.", 
            "job_id": new_job.id,
            "questions_added": len(job.screening_questions) if job.screening_questions else 0,
            "skills_added": len(job.required_skills) if job.required_skills else 0,
            "coding_questions_linked": len(job.coding_question_ids) if job.coding_question_ids else 0
        }

    except Exception as e:
        db.rollback()
        print(f"Error creating job: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while saving the job to the database.")


@app.get("/jobs")
def get_active_jobs(db: Session = Depends(get_db)):
    jobs = db.query(Job).filter(Job.is_active == True, Job.is_deleted == False).order_by(Job.created_at.desc()).all()
    
    return [
        {
            "id": job.id,
            "title": job.title,
            "company_name": job.company_name,
            "location": job.location,
            "job_type": job.job_type,
            "salary_range": job.salary_range,
            "description": job.description,
            "created_at": job.created_at,
            "poster_id": job.poster_id,
            "poster_logo": job.poster.profile_picture_url if job.poster else None
        } 
        for job in jobs
    ]


@app.get("/jobs/{job_id}")
def get_job_details(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    if job.is_deleted:
        raise HTTPException(status_code=404, detail="Job is no longer available")
    
    return {
        "id": job.id,
        "title": job.title,
        "company_name": job.company_name,
        "location": job.location,
        "job_type": job.job_type,
        "salary_range": job.salary_range,
        "description": job.description,
        "created_at": job.created_at,
        "poster_id": job.poster_id,
        "is_active": job.is_active,
        "poster_logo": job.poster.profile_picture_url if job.poster else None,
        "screening_questions": [
            {
                "id": q.id,
                "question_text": q.question_text,
                "expected_answer": q.expected_answer
            }
            for q in job.screening_questions
        ] if job.screening_questions else []
    }


@app.get("/my-jobs")
def get_my_jobs(user_id: int, db: Session = Depends(get_db)):
    jobs = db.query(Job).filter(
        Job.poster_id == user_id
    ).order_by(Job.created_at.desc()).all()
    
    return [
        {
            "id": job.id,
            "title": job.title,
            "company_name": job.company_name,
            "location": job.location,
            "job_type": job.job_type,
            "created_at": job.created_at,
            "is_active": job.is_active,
            "is_deleted": getattr(job, "is_deleted", False),
            "application_count": len(job.applications)
        }
        for job in jobs
    ]

@app.put("/jobs/{job_id}/toggle-status")
def toggle_job_status(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id, Job.is_deleted == False).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or has been deleted")

    job.is_active = not job.is_active
    db.commit()
    
    return {"message": "Status updated", "is_active": job.is_active}

@app.delete("/jobs/{job_id}")
def delete_job(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id, Job.is_deleted == False).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or already deleted")
    
    active_assessment = db.query(Assessment).join(Application).filter(
        Application.job_id == job_id,
        Assessment.status == "in_progress"
    ).first()

    if active_assessment:
        raise HTTPException(
            status_code=400, 
            detail="Cannot delete this job: One or more candidates are currently taking the assessment."
        )

    application_count = db.query(Application).filter(Application.job_id == job_id).count()

    if application_count > 0:
        job.is_deleted = True
        job.is_active = False 
        
        # Expire pending assessments
        pending_assessments = db.query(Assessment).join(Application).filter(
            Application.job_id == job_id,
            Assessment.status == "pending"
        ).all()
        
        for assessment in pending_assessments:
            assessment.status = "expired"
            
        db.commit()
        return {"message": "Job successfully deleted. Historical candidate data preserved."}
    
    db.delete(job)
    db.commit()
    return {"message": "Job deleted completely (No applications existed)."}

# Coding Question Endpoints

@app.post("/coding-questions/")
def create_coding_question(
    request: CodingQuestionCreate, 
    user_id: int,
    db: Session = Depends(get_db)
):
    try:
        new_question = CodingQuestion(
            title=request.title,
            description=request.description,
            difficulty=request.difficulty,
            topic=request.topic,
            creator_id=user_id,
            example=request.example,
            is_public=request.is_public,
            source=request.source
        )
        db.add(new_question)
        db.flush() 

        for sc in request.starter_codes:
            new_sc = StarterCode(
                question_id=new_question.id,
                language_id=sc.language_id,
                language_name=sc.language_name,
                code=sc.code
            )
            db.add(new_sc)

        for tc in request.test_cases:
            new_tc = TestCase(
                question_id=new_question.id,
                input_data=tc.input_data,
                expected_output=tc.expected_output,
                is_hidden=tc.is_hidden
            )
            db.add(new_tc)

        db.commit()
        db.refresh(new_question)
        
        return {
            "success": True, 
            "message": "Question created successfully!", 
            "question_id": new_question.id
        }

    except Exception as e:
        db.rollback()
        print(f"Error creating question: {e}")
        raise HTTPException(status_code=500, detail="Failed to create coding question.")
    
@app.get("/coding-questions/public")
def get_public_coding_questions(db: Session = Depends(get_db)):
    questions = db.query(CodingQuestion).filter(CodingQuestion.is_public == True).all()
    
    return [
        {
            "id": q.id,
            "title": q.title,
            "description": q.description,
            "example": q.example, 
            "difficulty": q.difficulty,
            "topic": q.topic,
            "source": q.source,
            "is_public": q.is_public,
            "creator_id": q.creator_id 
        }
        for q in questions
    ]

@app.get("/coding-questions/me")
def get_my_coding_questions(user_id: int, db: Session = Depends(get_db)):
    questions = db.query(CodingQuestion).filter(CodingQuestion.creator_id == user_id).all()
    
    return [
        {
            "id": q.id,
            "title": q.title,
            "description": q.description,
            "example": q.example,
            "difficulty": q.difficulty,
            "topic": q.topic,
            "source": q.source,
            "is_public": q.is_public,
            "creator_id": q.creator_id
        }
        for q in questions
    ]


@app.get("/coding-questions/{question_id}")
def get_coding_question_details(
    question_id: int, 
    user_id: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    question = db.query(CodingQuestion).filter(CodingQuestion.id == question_id).first()
    

    if not question:
        raise HTTPException(status_code=404, detail="Coding question not found.")
        
    if not question.is_public and question.creator_id != user_id:
        raise HTTPException(status_code=403, detail="You do not have permission to view this private question.")
        
    return {
        "id": question.id,
        "title": question.title,
        "description": question.description,
        "example": question.example,
        "difficulty": question.difficulty,
        "topic": question.topic,
        "is_public": question.is_public,
        "source": question.source,
        "starter_codes": [
            {
                "language_id": sc.language_id,
                "language_name": sc.language_name,
                "code": sc.code
            } for sc in question.starter_codes
        ],
        "test_cases": [
            {
                "input_data": tc.input_data,
                "expected_output": tc.expected_output,
                "is_hidden": tc.is_hidden
            } for tc in question.test_cases
        ]
    }

# BlogsFeed Endpoints

@app.post("/posts")
def create_post(
    post_data: CreatePostSchema, 
    db: Session = Depends(get_db),
    current_user_id: int = Depends(get_current_user_id)
):
    new_post = Post(
        author_id=current_user_id,
        content=post_data.content,
        image_url=post_data.image_url,
        attached_job_id=post_data.attached_job_id
    )
    
    db.add(new_post)
    db.commit()
    db.refresh(new_post)
    
    return {
        "message": "Post created successfully", 
        "id": new_post.id
    }



@app.get("/posts")
def get_feed(
    db: Session = Depends(get_db), 
    current_user_id: int = Depends(get_current_user_id)
):
    posts = db.query(Post).order_by(Post.created_at.desc()).all()
    
    feed_data = []
    for p in posts:
        vote_count = sum(v.dir for v in p.votes) 
        user_vote = next((v.dir for v in p.votes if v.user_id == current_user_id), 0)

        comments_data = []
        for c in p.comments:
            c_vote_count = sum(v.dir for v in c.votes)
            c_user_vote = next((v.dir for v in c.votes if v.user_id == current_user_id), 0)
            
            comments_data.append({
                "id": c.id,
                "content": c.content,
                "author_name": c.author.name,
                "author_avatar": c.author.profile_picture_url,
                "created_at": c.created_at,
                "vote_count": c_vote_count,
                "user_vote": c_user_vote
            })

        feed_data.append({
            "id": p.id,
            "content": p.content,
            "created_at": p.created_at,
            "author_name": p.author.name,
            "image_url": p.image_url,
            "author_role": p.author.role,
            "author_avatar": p.author.profile_picture_url,
            "vote_count": vote_count,
            "user_vote": user_vote,
            "attached_job": {
                "id": p.job.id,
                "title": p.job.title,
                "location": p.job.location,
                "salary": p.job.salary_range
            } if p.job else None,
            "comments": comments_data
        })

    return feed_data

@app.post("/comments")
def add_comment(comment: CreateCommentSchema, db: Session = Depends(get_db), current_user_id: int = Depends(get_current_user_id)):
    new_comment = Comment(
        author_id=current_user_id,
        post_id=comment.post_id,
        content=comment.content
    )
    db.add(new_comment)
    db.commit()
    return {"message": "Comment added"}


@app.post("/upload-post-image")
async def upload_post_image(
    file: UploadFile = File(...),
):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are allowed.")

    contents = await file.read()
    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="Image too large (max 5MB)")

    file_extension = file.filename.split(".")[-1]
    s3_key = f"posts/{uuid.uuid4()}.{file_extension}"

    try:
        S3_BUCKET_NAME = os.getenv("S3_PROFILE_BUCKET_NAME")
        region = os.getenv("AWS_REGION")

        s3_client.put_object(
            Bucket=S3_BUCKET_NAME,
            Key=s3_key,
            Body=contents,
            ContentType=file.content_type,
        )
        s3_url = f"https://{S3_BUCKET_NAME}.s3.{region}.amazonaws.com/{s3_key}"

        return {
            "success": True,
            "file_url": s3_url, 
            "filename": file.filename
        }

    except Exception as e:
        print(f"Error uploading image: {e}")
        raise HTTPException(status_code=500, detail="Failed to upload image to S3")
    


@app.post("/posts/{post_id}/vote")
def vote_post(
    post_id: int, 
    vote: VoteCreate, 
    db: Session = Depends(get_db), 
    current_user_id: int = Depends(get_current_user_id)
):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    existing_vote = db.query(PostVote).filter(
        PostVote.post_id == post_id, 
        PostVote.user_id == current_user_id
    ).first()

    if vote.dir == 0:
        if existing_vote:
            db.delete(existing_vote)
            db.commit()
        return {"message": "Vote removed"}

    if existing_vote:
        existing_vote.dir = vote.dir
    else:
        new_vote = PostVote(post_id=post_id, user_id=current_user_id, dir=vote.dir)
        db.add(new_vote)
    
    db.commit()
    return {"message": "Vote registered"}


@app.post("/comments/{comment_id}/vote")
def vote_comment(
    comment_id: int, 
    vote: VoteCreate, 
    db: Session = Depends(get_db), 
    current_user_id: int = Depends(get_current_user_id)
):
    comment = db.query(Comment).filter(Comment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")

    existing_vote = db.query(CommentVote).filter(
        CommentVote.comment_id == comment_id, 
        CommentVote.user_id == current_user_id
    ).first()

    if vote.dir == 0:
        if existing_vote:
            db.delete(existing_vote)
            db.commit()
        return {"message": "Vote removed"}

    if existing_vote:
        existing_vote.dir = vote.dir
    else:
        new_vote = CommentVote(comment_id=comment_id, user_id=current_user_id, dir=vote.dir)
        db.add(new_vote)
    
    db.commit()
    return {"message": "Vote registered"}

# Skill Extraction Endpoint

@app.get("/extract-cv-skills/{cv_id}")
async def extract_cv_skills(cv_id: int, job_id: int, db: Session = Depends(get_db)):
    cv = db.query(CV).filter(CV.id == cv_id).first()
    if not cv:
        raise HTTPException(status_code=404, detail="CV not found in the database. Please upload the CV first before trying to extract skills.")

    existing_application = db.query(Application).filter(
        Application.seeker_id == cv.user_id,
        Application.job_id == job_id
    ).first()
    if existing_application:
        raise HTTPException(status_code=400, detail="User has already applied to this job, cannot re-extract skills from CV.")
        
    try:
        s3_response = await run_in_threadpool(requests.get, cv.file_url)
        if s3_response.status_code != 200:
            raise HTTPException(status_code=404, detail="CV file could not be retrieved from S3. Please upload the CV again.")
            
        file_bytes = s3_response.content
        resume_text = await run_in_threadpool(cvextractor.get_text_from_pdf_bytes, file_bytes)
        
        if not resume_text:
            raise HTTPException(status_code=500, detail="Could not read text from this PDF. Please ensure it is the readable PDF and try again.")
        extracted_skills_raw = await run_in_threadpool(
            cvextractor.extract_hybrid_skills, resume_text
        )
        
        final_stack = [
            {"skill": s['O*NET Official'], "found_as": s['SkillNer Found As']} 
            for s in sorted(extracted_skills_raw, key=lambda x: x['O*NET Official'])
        ]
        
        return {"skills": final_stack}

    except HTTPException:
        raise

    except Exception as e:
        print(f"Error during CV extraction: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while scanning the CV.")

# View Stage I Applicants Endpoint

@app.get("/jobs/{job_id}/applicants")
def stageI_get_job_applicants(job_id: int, db: Session = Depends(get_db)):
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        applications = db.query(Application).filter(
            Application.job_id == job_id
        ).all()

        applicant_data = []
        for app in applications:
            user = db.query(User).filter(User.id == app.seeker_id).first()
            cv = db.query(CV).filter(CV.id == app.cv_id).first()
            
            if user and cv:
                applicant_data.append({
                    "application_id": app.id,
                    "candidate_name": user.name,
                    "candidate_email": user.email,
                    "cv_url": cv.file_url,
                    "status": app.status,
                    "applied_at": app.applied_at,
                    "hybrid_score": app.hybrid_score,
                    "semantic_score": app.semantic_score,
                    "lexical_purity": app.lexical_purity
                })

        return {
            "job_title": job.title,
            "is_deleted": getattr(job, "is_deleted", False),
            "is_active": getattr(job, "is_active", False),
            "applicants": applicant_data
        }

    except HTTPException:
        raise

    except Exception as e:
        print(f"Error fetching applicants: {e}")
        raise HTTPException(status_code=500, detail="Internal Server Error while fetching applicants.")
    
# Apply to Job Endpoint

@app.post("/apply/{job_id}")
async def apply_to_job(
    job_id: int, 
    request: ApplyJobSchema, 
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    job = db.query(Job).filter(Job.id == job_id, Job.is_deleted == False).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    if not job.is_active:
        raise HTTPException(status_code=400, detail="Cannot apply to an inactive job")

    user = db.query(User).filter(User.id == request.seeker_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    existing_application = db.query(Application).filter(
        Application.job_id == job_id,
        Application.seeker_id == request.seeker_id
    ).first()
    if existing_application:
        raise HTTPException(status_code=400, detail="You have already applied to this job")
    
    cv = db.query(CV).filter(CV.id == request.cv_id, CV.user_id == request.seeker_id).first()
    if not cv:
        raise HTTPException(status_code=404, detail="No CV found for this user")

    if request.verified_skills:
        existing_cv_skills_count = db.query(CVSkill).filter(CVSkill.cv_id == cv.id).count()
        if existing_cv_skills_count == 0:
            cv_skills_to_add = [CVSkill(cv_id=cv.id, skill_name=s) for s in request.verified_skills]
            db.add_all(cv_skills_to_add)
            db.flush()

    score_dict = {}
    
    try:
        s3_response = requests.get(cv.file_url)
        if s3_response.status_code == 200:
            file_bytes = s3_response.content
            
            resume_text = await run_in_threadpool(cvextractor.get_text_from_pdf_bytes, file_bytes)
            
            if resume_text and request.verified_skills:
                formatted_resume_skills = [{"skill": s} for s in request.verified_skills]
                formatted_jd_skills = [skill.skill_name for skill in job.required_skills]
                
                score_dict = await run_in_threadpool(
                    cvscorer.calculate_match_score, 
                    job_text=job.description, 
                    resume_text=resume_text, 
                    resume_skills=formatted_resume_skills,
                    jd_skills=formatted_jd_skills
                )
                    
    except Exception as e:
        print(f"Warning: AI Scoring failed, saving application anyway. Error: {e}")
    
    hybrid_score = score_dict.get("hybrid_score") if score_dict else None

    print(f"SAVING APPLICATION: Job {job_id} | User {user.id} | AI Score: {hybrid_score}%")

    new_application = Application(
        job_id=job_id,
        seeker_id=user.id,
        cv_id=cv.id,
        status="pending", 
        hybrid_score=hybrid_score,
        semantic_score=score_dict.get("semantic_score") if score_dict else None,
        lexical_purity=score_dict.get("lexical_purity") if score_dict else None,
        raw_cosine=score_dict.get("raw_cosine") if score_dict else None
    )
        
    db.add(new_application)
    db.commit()
    db.refresh(new_application)

    secure_token = str(uuid.uuid4())
    new_assessment = Assessment(
        application_id=new_application.id,
        secure_token=secure_token,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=48),
        status="pending",
        duration_minutes=job.assessment_duration
    )
    db.add(new_assessment)
    db.commit()

    background_tasks.add_task(
        missc.send_postmark_task,
        candidate_email=user.email,
        candidate_name=user.name,
        job_title=job.title,
        secure_token=secure_token
    )

    return {
        "message": "Application submitted and assessment sent automatically", 
        "application_id": new_application.id,
        "scores": {
            "hybrid_score": new_application.hybrid_score,
            "semantic_score": new_application.semantic_score,
            "lexical_purity": new_application.lexical_purity,
        },
        "matched_skills": score_dict.get("matched_skills", []) if score_dict else [],
        "missing_skills": score_dict.get("missing_skills", []) if score_dict else [],
        "verified_skills": request.verified_skills
    }


@app.post("/applications/{application_id}/resend-assessment")
def send_assessment(application_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    
    application = db.query(Application).filter(Application.id == application_id).first()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found.")
        
    user = db.query(User).filter(User.id == application.seeker_id).first()
    job = db.query(Job).filter(Job.id == application.job_id).first()

    secure_token = str(uuid.uuid4())
    assessment = db.query(Assessment).filter(Assessment.application_id == application.id).first()
    
    if assessment:
        assessment.secure_token = secure_token
        assessment.expires_at = datetime.now(timezone.utc) + timedelta(hours=48)
        assessment.status = "pending"
        assessment.duration_minutes = job.assessment_duration
    else:
        new_assessment = Assessment(
            application_id=application.id,
            secure_token=secure_token,
            expires_at=datetime.now(timezone.utc) + timedelta(hours=48),
            status="pending",
            duration_minutes=job.assessment_duration
        )
        db.add(new_assessment)
    application.status = "pending"
    db.commit()

    background_tasks.add_task(
        missc.send_postmark_task,
        candidate_email=user.email,
        candidate_name=user.name,
        job_title=job.title,
        secure_token=secure_token
    )

    return {"success": True, "message": "Email manually triggered via Postmark API!"}

# Assessment Endpoint
@app.get("/assessment/validate/{token}")
def validate_assessment_token(token: str, db: Session = Depends(get_db), current_user_id: Optional[int] = Depends(get_current_user_id)):
    assessment = db.query(Assessment).filter(Assessment.secure_token == token).first()

    if not assessment:
        raise HTTPException(status_code=404, detail="Invalid assessment link.")

    if assessment.application.seeker_id != current_user_id:
        raise HTTPException(status_code=403, detail="You do not have permission to access this assessment.")
    
    if assessment.status == "locked":
        raise HTTPException(status_code=403, detail="This assessment has been locked due to proctoring violations.")
    
    if assessment.status not in ["pending", "in_progress"]:
        raise HTTPException(status_code=400, detail="This assessment has already been completed.")
        
    current_time = datetime.now(timezone.utc)
    expires_at_aware = (
        assessment.expires_at.replace(tzinfo=timezone.utc)
        if assessment.expires_at.tzinfo is None
        else assessment.expires_at
    )
    
    if current_time > expires_at_aware:
        assessment.status = "expired"
        db.commit()
        raise HTTPException(status_code=400, detail="This assessment link has expired.")


    if not assessment.started_at:
        assessment.started_at = current_time
        assessment.status = "in_progress"
        db.commit()

    started_at_aware = (
        assessment.started_at.replace(tzinfo=timezone.utc)
        if assessment.started_at.tzinfo is None
        else assessment.started_at
    )
    absolute_deadline = started_at_aware + timedelta(minutes=assessment.duration_minutes)
    
    time_left_seconds = int((absolute_deadline - current_time).total_seconds())

    if time_left_seconds <= 0:
        assessment.status = "expired"
        db.commit()
        raise HTTPException(status_code=400, detail="Time has expired for this assessment.")

    application = assessment.application
    job = application.job
    
    questions_data = []
    for jq in job.coding_questions:
        q = jq.question
        
        starter_codes_list = []
        for sc in q.starter_codes:
            starter_codes_list.append({
                "language_name": sc.language_name.lower(),
                "code": sc.code
            })
        
        draft = db.query(Submission).filter(
            Submission.assessment_id == assessment.id,
            Submission.question_id == q.id
        ).first()

        questions_data.append({
            "id": q.id,
            "title": q.title,
            "description": q.description,
            "difficulty": q.difficulty,
            "starter_codes": starter_codes_list,
            "example": q.example,
            "saved_code": draft.code if draft else None,
            "saved_language": draft.language if draft else None
        })

    return {
        "valid": True,
        "assessment_id": assessment.id,
        "job_title": job.title,
        "candidate_id": application.seeker_id,
        "duration_seconds": time_left_seconds,
        "questions": questions_data
    }


@app.post("/assessment/run")
def run_assessment_code(req: RunCodeSchema, db: Session = Depends(get_db)):
    assessment = db.query(Assessment).filter(Assessment.secure_token == req.token).first()
    if not assessment:
        raise HTTPException(status_code=403, detail="Invalid or expired session.")

    cache_key = f"{assessment.id}_{req.question_id}"
    last_run = RUN_COOLDOWNS.get(cache_key)
    now = datetime.now(timezone.utc)
    
    if last_run and (now - last_run).total_seconds() < 5:
        raise HTTPException(status_code=429, detail="Please wait a moment before running again.")
        
    RUN_COOLDOWNS[cache_key] = now

    starter_code_record = db.query(StarterCode).filter(
        StarterCode.question_id == req.question_id,
        func.lower(StarterCode.language_name) == req.language.lower()
    ).first()

    if not starter_code_record:
        return {"console_output": f"System Error: The language '{req.language}' is not properly configured for this question."}
        
    language_id = starter_code_record.language_id

    test_cases = db.query(TestCase).filter(TestCase.question_id == req.question_id).all()
    if not test_cases:
        return {"console_output": "System Error: No test cases found for this question."}

    url = "https://judge0-ce.p.rapidapi.com/submissions?base64_encoded=false&wait=true"
    headers = {
        "x-rapidapi-key": os.getenv("RAPIDAPI_KEY"),
        "x-rapidapi-host": "judge0-ce.p.rapidapi.com",
        "Content-Type": "application/json"
    }

    console_output = "Running tests...\n"
    console_output += "-" * 30 + "\n"
    passed_count = 0
    test_result_objects = []

    for i, tc in enumerate(test_cases):
        payload = {
            "language_id": language_id,
            "source_code": req.code,
            "stdin": tc.input_data,
            "expected_output": tc.expected_output
        }

        try:
            response = requests.post(url, json=payload, headers=headers)
            response.raise_for_status()
            result = response.json()
            
            status = result.get("status", {}).get("description", "Unknown Error")
            prefix = f"Test Case {i+1} (Hidden)" if tc.is_hidden else f"Test Case {i+1}"

            passed = (status == "Accepted")

            actual_val = result.get("stdout") or result.get("compile_output") or result.get("stderr") or ""
            actual_val = str(actual_val).strip()

            if passed:
                passed_count += 1
                console_output += f"{prefix}: Passed\n"
            else:
                if tc.is_hidden:
                    console_output += f"{prefix}: Failed\n"
                else:
                    actual_output = result.get("compile_output") or result.get("stderr") or result.get("stdout") or "No output generated"

                    input_val = str(tc.input_data).strip() if tc.input_data else "None"
                    expected_val = str(tc.expected_output).strip() if tc.expected_output else "None"
                    actual_val = str(actual_output).strip()

                    console_output += f"{prefix}: Failed ({status})\n"
                    console_output += f"   Input:    {input_val}\n"
                    console_output += f"   Expected: {expected_val}\n"
                    console_output += f"   Actual:   {actual_val}\n"

            test_result_objects.append(
                SubmissionTestResult(
                    test_case_id=tc.id,
                    passed=passed,
                    status_text=status,
                    actual_output=actual_val
                )
            )

        except Exception as e:
            console_output += f"Test Case {i+1}: API Execution Error\n"
            print(f"Judge0 API Error: {e}")

    console_output += "-" * 30 + "\n"
    console_output += f"Result: {passed_count}/{len(test_cases)} Passed\n"
    is_last_submission = getattr(req, "last_submission", False)

    existing = db.query(Submission).filter(
        Submission.assessment_id == assessment.id,
        Submission.question_id == req.question_id,
    ).first()

    if existing:
        existing.code = req.code
        existing.language = req.language
        existing.passed_count = passed_count
        existing.total_count = len(test_cases)
        existing.submitted_at = now
        existing.is_final = is_last_submission 
        
        db.query(SubmissionTestResult).filter(SubmissionTestResult.submission_id == existing.id).delete()
        existing.test_results = test_result_objects
    else:
        new_submission = Submission(
            assessment_id=assessment.id,
            question_id=req.question_id,
            language=req.language,
            code=req.code,
            passed_count=passed_count,
            total_count=len(test_cases),
            submitted_at=now,
            is_final=is_last_submission,
        )
        new_submission.test_results = test_result_objects
        db.add(new_submission)

    if is_last_submission:
        assessment.completed_at = now

    db.commit()

    return {"console_output": console_output}



@app.post("/assessment/test")
def test_assessment_code(req: CustomRunSchema, db: Session = Depends(get_db)):
    assessment = db.query(Assessment).filter(Assessment.secure_token == req.token).first()
    if not assessment:
        raise HTTPException(status_code=403, detail="Invalid or expired session.")

    starter_code_record = db.query(StarterCode).filter(
        StarterCode.question_id == req.question_id,
        func.lower(StarterCode.language_name) == req.language.lower()
    ).first()
    
    if not starter_code_record:
        return {"console_output": f"Language '{req.language}' not configured for this question."}

    url = "https://judge0-ce.p.rapidapi.com/submissions?base64_encoded=false&wait=true"
    headers = {
        "x-rapidapi-key": os.getenv("RAPIDAPI_KEY"),
        "x-rapidapi-host": "judge0-ce.p.rapidapi.com",
        "Content-Type": "application/json"
    }
    
    payload = {
        "language_id": starter_code_record.language_id,
        "source_code": req.code,
        "stdin": req.custom_stdin,
    }

    try:
        response = requests.post(url, json=payload, headers=headers)
        response.raise_for_status()
        result = response.json()
        status = result.get("status", {}).get("description", "Unknown")

        if status == "Accepted":
            stdout = result.get("stdout") or ""
            return {"console_output": f"Execution successful\n{'─' * 30}\n{stdout.strip() or '(no output)'}"}
        else:
            err = result.get("compile_output") or result.get("stderr") or result.get("stdout") or ""
            return {"console_output": f"{status}\n{'─' * 30}\n{err.strip()}"}

    except Exception as e:
        print(f"Judge0 Custom Test Error: {e}")
        return {"console_output": "Execution service unreachable. Try again."}
    

@app.post("/assessment/save")
def save_assessment_code(req: SaveCodeSchema, db: Session = Depends(get_db)):
    """Persist code snapshots without running Judge0. Used for autosave and proctoring lock."""
    assessment = db.query(Assessment).filter(Assessment.secure_token == req.token).first()
    if not assessment:
        raise HTTPException(status_code=403, detail="Invalid or expired session.")

    now = datetime.now(timezone.utc)

    for entry in req.submissions:
        question_id = entry.get("question_id")
        language = entry.get("language", "")
        code = entry.get("code", "")
        
        if not question_id or not code:
            continue

        existing = db.query(Submission).filter(
            Submission.assessment_id == assessment.id,
            Submission.question_id == question_id,
        ).first()

        if existing:
            existing.code = code
            existing.language = language
            existing.submitted_at = now
            if not existing.is_final:
                existing.is_final = False
        else:
            db.add(Submission(
                assessment_id=assessment.id,
                question_id=question_id,
                language=language,
                code=code,
                passed_count=0,
                total_count=0,
                submitted_at=now,
                is_final=False,
            ))

    if req.reason == "proctoring_lock":
        assessment.status = "locked"
        assessment.completed_at = now
        if req.lock_reason:
            assessment.lock_reason = req.lock_reason
        assessment.application.status = "assessment_locked"

    if req.reason == "tab_warning":
        assessment.proctoring_flags = (assessment.proctoring_flags or 0) + 1

    db.commit()
    return {"saved": True}

@app.post("/assessment/complete")
def complete_assessment(token: str, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    assessment = db.query(Assessment).filter(Assessment.secure_token == token).first()
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")

    def run_scoring():
        bg_db = SessionLocal()
        try:
            missc.calculate_and_save_coding_score(assessment.id, bg_db)
        finally:
            bg_db.close()

    background_tasks.add_task(run_scoring)
    return {"status": "grading_in_progress"}

# View Stage II Applicants Endpoint

@app.get("/jobs/{job_id}/stage-2-applicants")
def get_stage2_applicants(job_id: int, db: Session = Depends(get_db)):
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        applications = db.query(Application).filter(
            Application.job_id == job_id,
            Application.status != "pending"
        ).all()

        applicant_data = []
        for app in applications:
            user = db.query(User).filter(User.id == app.seeker_id).first()
            cv = db.query(CV).filter(CV.id == app.cv_id).first()
            assessment = app.assessment

            if user and cv and assessment:
                submissions = db.query(Submission).filter(Submission.assessment_id == assessment.id).all()
                total_tests = sum(sub.total_count for sub in submissions if sub.total_count)
                passed_tests = sum(sub.passed_count for sub in submissions if sub.passed_count)

                applicant_data.append({
                    "application_id": app.id,
                    "candidate_name": user.name,
                    "candidate_email": user.email,
                    "cv_url": cv.file_url,
                    "application_status": app.status,
                    
                    "hybrid_score": app.hybrid_score or 0.0,
                    "semantic_score": app.semantic_score or 0.0,
                    "lexical_purity": app.lexical_purity or 0.0,
                    
                    "coding_score": assessment.coding_score or 0.0,
                    "passed_tests": passed_tests,
                    "total_tests": total_tests,
                    "proctoring_flags": assessment.proctoring_flags,
                    "assessment_status": assessment.status,
                    "lock_reason": assessment.lock_reason
                })

        return {
            "job_title": job.title,
            "is_deleted": getattr(job, "is_deleted", False),
            "applicants": applicant_data
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching Stage 2 applicants: {e}")
        raise HTTPException(status_code=500, detail="Internal Server Error while fetching Stage 2 applicants.")


@app.put("/applications/{application_id}/decision")
def update_application_decision(application_id: int, payload: DecisionPayload, db: Session = Depends(get_db)):
    if payload.status not in ["accepted", "rejected", "assessment_completed"]:
        raise HTTPException(status_code=400, detail="Invalid status update.")
        
    application = db.query(Application).filter(Application.id == application_id).first()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    application.status = payload.status
    db.commit()

    if payload.status in ["accepted", "rejected"]:
        user = db.query(User).filter(User.id == application.seeker_id).first()
        job = db.query(Job).filter(Job.id == application.job_id).first()
        
        if user and job:
            missc.send_decision_email(
                to_email=user.email, 
                candidate_name=user.name, 
                job_title=job.title, 
                status=payload.status, 
                custom_message=payload.custom_message
            )

    return {"message": "Status updated and email dispatched", "status": payload.status}

@app.get("/applications/{application_id}/code-submissions")
def get_candidate_code_submissions(application_id: int, db: Session = Depends(get_db)):
    application = db.query(Application).filter(Application.id == application_id).first()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found.")

    if not application.assessment:
        return {"submissions": []}

    submissions = db.query(Submission).filter(
        Submission.assessment_id == application.assessment.id,
        Submission.is_final == True
    ).all()

    results = []
    for sub in submissions:
        question = sub.question
        
        test_case_details = []
        for index, tr in enumerate(sub.test_results):
            test_case_details.append({
                "test_number": index + 1,
                "is_hidden": tr.test_case.is_hidden if tr.test_case else True,
                "passed": tr.passed,
                "status_text": tr.status_text,
                "input_data": tr.test_case.input_data if tr.test_case else "N/A",
                "expected_output": tr.test_case.expected_output if tr.test_case else "N/A",
                "actual_output": tr.actual_output or "No output"
            })
            
        results.append({
            "question_title": question.title if question else "Unknown Question",
            "language": sub.language,
            "code": sub.code,
            "passed_tests": sub.passed_count,
            "total_tests": sub.total_count,
            "test_results": test_case_details
        })

    return {"submissions": results}