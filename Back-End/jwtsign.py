"""
jwtsign.py

This module was developed with research assistance from Google Gemini (generative AI),
in accordance with CO3201 guidelines. The AI-assisted research was reviewed and
implemented by the author, including:
- Researching the PyJWT library API and token signing patterns
- Suggesting the inclusion of the exp (expiry) attribute in the JWT payload
- The final signing logic, secret key handling, and HTTPOnly cookie strategy were
  implemented and verified by the author
"""

import jwt
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException
from dotenv import load_dotenv
import os
from sqlalchemy.orm import Session
from models.Models import *
from database import SessionLocal


load_dotenv()

JWT_SECRET = os.getenv("JWT_SECRET")
JWT_ALGORITHM = "HS256"


def sign(email, role, id):
    payload = {
        "email": email,
        "role": role,
        "user_id": id,
        "exp": datetime.now(timezone.utc) + timedelta(hours=24),
    }
    token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return token

def decode(token: str):
    try:
        decoded_token = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return decoded_token
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def signup(db: Session, name: str, email: str, role: str):
    user = db.query(User).filter(User.email == email).first()
    if user:
        raise HTTPException(status_code=400, detail="Email already registered")

    try:
        new_user = User(
            name=name,
            email=email,
            role=role
        )
        db.add(new_user)
        db.commit()
        db.refresh(new_user)

        return {"message": "Signup successful. Please verify your email."}

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating user: {str(e)}")
    
def signin(db: Session, email: str):
    user = db.query(User).filter(User.email == email).first()
    
    if not user:
        raise HTTPException(status_code=400, detail="Email not registered")
    token = sign(user.email, user.role, user.id)
    return (token, user.id, user.role)




