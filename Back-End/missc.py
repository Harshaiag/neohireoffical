"""
missc.py

This module was developed with the assistance of Google Gemini (generative AI),
in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
debugged, and iteratively refined by the author, including:
- Constructing the HtmlBody payload for send_postmark_task (assessment invitation email)
- Constructing the HtmlBody payload and custom message insertion for send_decision_email
- The final email templates and Postmark API integration were authored and refined by the author
"""

import os
import requests
from models.Models import *
from sqlalchemy.orm import Session

def send_postmark_task(candidate_email: str, candidate_name: str, job_title: str, secure_token: str):
    # Sends the email using Postmark's official REST API.
    
    assessment_link = f"{os.getenv('FRONTEND_URL')}/assessment-launcher?token={secure_token}"
    url = "https://api.postmarkapp.com/email"
    
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-Postmark-Server-Token": os.getenv("POSTMARK_SERVER_TOKEN")
    }
    
    payload = {
        "From": os.getenv("POSTMARK_FROM_EMAIL"),
        "To": candidate_email,
        "Subject": f"Action Required: Technical Assessment for {job_title}",
        "HtmlBody": f"""
            <div style="font-family: Arial, sans-serif; color: #333;">
                <h2>Hello {candidate_name},</h2>
                <p>Please complete your technical assessment within the next 48 hours. Ensure you are in a well-lit room with a working webcam for identity verification.</p>
                <br>
                <a href="{assessment_link}" target="_blank" rel="noopener noreferrer" style="background-color: #1DB954; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">
                    Begin Assessment
                </a>
                <br><br>
                <p>Best regards,<br><strong>The NeoHire Team</strong></p>
            </div>
        """,
        "MessageStream": "outbound"
    }

    try:
        response = requests.post(url, json=payload, headers=headers)
        response.raise_for_status()
        print(f"Postmark email successfully sent to {candidate_email}!")
    except requests.exceptions.HTTPError as err:
        print(f"Postmark API Error: {response.text}")
    except Exception as e:
        print(f"System Error sending email: {e}")


def calculate_and_save_coding_score(assessment_id: int, db: Session):
    assessment = db.query(Assessment).filter(Assessment.id == assessment_id).first()
    if not assessment:
        return

    submissions = db.query(Submission).filter(Submission.assessment_id == assessment_id).all()
    
    total_tests = sum(sub.total_count for sub in submissions if sub.total_count)
    passed_tests = sum(sub.passed_count for sub in submissions if sub.passed_count)

    code_score = 0.0
    if total_tests > 0:
        code_score = (passed_tests / total_tests) * 100.0

    assessment.coding_score = round(code_score, 2)
    assessment.status = "completed"

    if assessment.application:
        assessment.application.status = "assessment_completed"
        
    db.commit()


def send_decision_email(to_email: str, candidate_name: str, job_title: str, status: str, custom_message: str):
    url = "https://api.postmarkapp.com/email"
    headers = {
        "X-Postmark-Server-Token": os.getenv("POSTMARK_SERVER_TOKEN"),
        "Content-Type": "application/json",
        "Accept": "application/json"
    }
    
    subject = f"Update on your application for {job_title} at NeoHire"
    
    if status == "accepted":
        headline = f"Congratulations {candidate_name}!"
        body_text = f"We are thrilled to let you know that you have successfully passed Stage II for the <strong>{job_title}</strong> position."
    else:
        headline = f"Hi {candidate_name},"
        body_text = f"Thank you for taking the time to complete the coding assessment for the <strong>{job_title}</strong> role. Unfortunately, we have decided to move forward with other candidates at this time."

    custom_block = ""
    if custom_message:
        custom_block = f"""
        <div style='margin-top: 20px; padding: 15px; border-left: 4px solid #1DB954; background-color: #f9f9f9; color: #333;'>
            <strong>A message from the hiring team:</strong><br/>
            {custom_message}
        </div>
        """

    html_body = f"""
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #222;">{headline}</h2>
        <p>{body_text}</p>
        {custom_block}
        <br/>
        <p>Best regards,<br/>The NeoHire Team</p>
    </div>
    """

    payload = {
        "From": os.getenv("POSTMARK_FROM_EMAIL"),
        "To": to_email,
        "Subject": subject,
        "HtmlBody": html_body,
        "MessageStream": "outbound"
    }

    try:
        requests.post(url, json=payload, headers=headers)
    except Exception as e:
        print(f"Failed to send Postmark email: {e}")