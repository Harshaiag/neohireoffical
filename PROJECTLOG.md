# Project Log

## Week 1 -- 6th Oct 2025
* Conducted initial research into the project scope, identifying key objectives and potential challenges.
* Began evaluating potential frameworks and APIs needed to meet project requirements.
* Focused on learning core AWS services (EC2, S3, Lambda) to understand cloud deployment.

## Week 2 -- 13th Oct 2025
* Researched the Judge0 API (https://ce.judge0.com/).
* Completed and submitted the formal Project Plan document.
* Held a meeting with the supervisor to discuss the project direction, receive feedback on the plan, and review initial technology considerations.
* Conducted research into AngularJS as a potential frontend framework.

## Week 3 -- 20th Oct 2025
* Researched FastAPI as a modern, high-performance Python framework for building the backend API.
* Explored the React + Vite ecosystem for a fast and modern frontend development experience.
* Compared the pros and cons of the researched technologies (Angular vs. React, FastAPI vs. other Python frameworks) to make a final decision.

## Week 4 -- 27th Oct 2025
* Decided to proceed with **FastAPI** for the backend and **React + Vite** for the frontend.
* Started the interim report, **summarising** all research, justifying the chosen tech stack, and outlining the initial system architecture.

## Week 5 -- 3rd Nov 2025
* Began the database design phase.
* Started creating initial Class Diagrams to model the main entities: `User`, `Profile`, `CV`, `Submission`.
* Started demo implementation of the authentication module.
* Set up a new demo private project in the Firebase console and enabled **Firebase Authentication**.
* Considered and decided to use Tailwind CSS.

## Week 6 (Reading Week)
* **Focus and Completion of Interim Report:** Almost completed the Interim Report and made necessary diagrams for the report. 

## Week 7 -- 10th Nov 2025
* Translated the class diagrams into a concrete schema using **SQLAlchemy ORM** models in the FastAPI backend.
* Began planning and blueprinting the CV extractor module.
* Researched Python libraries for PDF parsing (like `pdfplumber`) and text extraction.
* Investigated NLP libraries (like `spaCy`) to identify names, emails, phone numbers, and skills.
* Pushed the initial project structure, including separate directories for `backend` (FastAPI) and `frontend` (React/Vite), a `.gitignore` file in the main GitLab.
* **Final Touches for Interim Report before submission.**

## Week 8 -- 17th Nov 2025
* Finalised the initial back-end environment and configured the `Database.py` file.
* Added `CORSMiddleware` to ensure the front-end and back-end could communicate securely.
* Integrated **Vite.js** and **TailwindCSS** into the project structure to establish the user interface framework.
* Updated the `ProjectLOG.md` file to record the initial setup and commit history.

## Week 9 -- 24th Nov 2025
* Started researching the **CV Extractor** module as originally outlined in the project plan.
* Investigated **SpaCy NLP** to identify if it could accurately extract names, email addresses, and skills from uploaded resumes.
* Researched **AWS Lambda** functions to see if serverless computing could handle the heavy processing required for parsing PDF documents.

## Week 10 -- 1st Dec 2025
* Attempted to build a basic prototype for the CV extractor using the Python libraries researched the previous week.
* Encountered significant difficulties with inconsistent data extraction due to the variety of PDF layouts.
* Realised that fixing these parsing issues was becoming too time-consuming and was delaying the core development of the platform.

## Week 11 -- 8th Dec 2025
* Made the decision to **scrap the CV Extractor prototype** to prevent further delays.
* Shifted the project focus entirely to the **MVP (Minimum Viable Product)** model, prioritising the Job Seeker and Job Poster dashboards.
* Organised the existing code and prepared the repository for the upcoming winter break.

## Winter Break -- 15th Dec 2025 to 4th Jan 2026
* **Christmas Holidays:** No project work was undertaken during this period.

## Week 15 -- 5th Jan 2026
* Created the `App.tsx` file and set up `FirebaseConfig.js` to manage user authentication.
* Designed the database model for the **User** and established the initial database connection logic in `Database.py`.
* Built the initial API endpoints to handle user creation and database persistence.

## Week 16 -- 12th Jan 2026
* Renamed the sign-in components and added a **Forgot Password** and **Verify Email** page.
* Developed the main front-end layout components, including the **Dashboard**, **Footer**, and **Navbar**.
* Set up the client-side routing to allow navigation between the login screen and the main application dashboard.

## Week 17 -- 19th Jan 2026
* Added the **Logout** functionality and created specific endpoints for the Profile Page.
* Implemented token-protected routes and created a **Not Found** page to handle invalid URLs.
* Secured the application by adding the backend URL to the `.env` file.
* Modified the footer design and added an image logo to the application.
* Created an endpoint to retrieve the user ID.

## Week 18 -- 26th Jan 2026
* Separated the main dashboard into two distinct views: one for **JobSeekers** and one for **JobPosters**.
* Modified the User Model to include a `Role` variable so the system can distinguish between user types.
* Integrated **AWS S3** to handle the storage and retrieval of user profile images.
* Updated the Navbar to display the user's profile image and added endpoints to fetch the avatar link.

## Week 19 -- 2nd Feb 2026
* Created `ManageJobs.tsx` to allow Job Posters to create and manage their job listings.
* Added a logo section for job creators and created the endpoints for managing jobs.
* Built the **Apply Job** and **Browse Jobs** pages to allow Job Seekers to find and apply for roles.
* Added a **CV Manage** section with a table view to let seekers upload and manage their CVs.
* Implemented the update profile endpoint and added an edit button on the profile page to allow users to change their name.
* Added the backend endpoints for handling job applications.

## Week 20 -- 9th Feb 2026
* Developed the main endpoints for the **Blogs Feed Page**.
* Created the database models for **Posts**, **Comments**, and **Votes**.
* Almost completed the Blogs Feed page, including the integration of upvote and downvote buttons.
* Restored the "Get Post" endpoint which had been accidentally removed.
* Added functionality to display the user's profile image within the comments section.
* Preparing for Interview of Principal Marker.
* Updated the `ProjectLog.md` file to the latest version.

## Week 21 -- 16th Feb 2026
* Working on the dissertation.
* Preoccupied with other university assignments and coursework.
* Researched the O*NET database for skill extraction (https://www.onetcenter.org/database.html#all-files) and discovered a Hugging Face model capable of scoring job descriptions against resume descriptions (https://huggingface.co/shashu2325/resume-job-matcher-lora).

## Week 22 -- 23rd Feb 2026
* Added database models for Screening Questions to evaluate candidates prior to them submitting their applications.
* Modified endpoints to support the new Screening Questions functionality.
* Updated `CreateJob.tsx` and `ApplyJob.tsx` to accommodate the Screening Questions.
* Implemented a CV Extractor that pulls skills using an O*NET CSV file.
* Built the extraction endpoint and initialised the extraction models in `main.py`.
* Added frontend capabilities for users to extract and edit their skills before submitting job applications.

## Week 23 -- 2nd Mar 2026
* Working on the dissertation.
* Preoccupied with other university assignments.
* Researched and familiarised myself with key terminology and concepts for running machine learning models.
* Acquired a free domain (neohire.me) for deploying the website and configuring it alongside other core services (Firebase Authentication and the Postmark email sender).

## Week 24 -- 9th Mar 2026
* Updated Python dependencies and the `requirements.txt` file.
* Created `CVscorer.py` to evaluate CVs utilising a Dense-Sparse Hybrid model derived from the researched Hugging Face model.
* Cleaned the O*NET CSV data by removing corporate names.
* Integrated an unstructured PDF scanner using YOLOX instead of pdfminer.
* Added a field in `CreateJob.tsx` to allow Job Posters to define required skills for CV scoring.
* Built `ViewApplicants.tsx` for Job Posters to review applicant results.
* Added backend endpoints to retrieve applicant results.
* Created a `missc` file for miscellaneous endpoint functions.
* Integrated the Postmark API and an endpoint function to dispatch assessment emails.
* Established the Assessment Model and incorporated a Resend button within the View Applicant section.

## Week 25 -- 16th Mar 2026
* Working on the dissertation.
* Preoccupied with other university assignments.

## Week 26 -- 23rd Mar 2026
* Working on the dissertation.
* Preoccupied with other university assignments.

## Week 27 -- 30th Mar 2026
* Added database models for Coding Questions and Test cases for the Coding Questions.
* Resolved a major bug in the application process to ensure the system points to the correct CV ID.
* Updated the `ProjectLog.md` file.

## Week 28 -- 6th Apr 2026
* Working on the dissertation.
* Preoccupied with other university assignments and coursework.

## Week 29 -- 13th Apr 2026
* Switched the production database to Supabase and updated the Docker Compose configuration accordingly.
* Added a health check endpoint for the AWS Target Group to monitor backend availability.
* Configured the AWS ALB keep-alive timeout to align with Uvicorn's connection handling.
* Added a dedicated Firebase email verification page to prevent verification emails from being flagged as spam.
* Pointed Docker Compose to the remote Docker Hub image for EC2 deployment via Launch Templates.
* Ran the model evaluation notebook on Google Colab and committed the finalised results and generated figures.

## Week 30 -- 20th Apr 2026
* Finalised and committed `Assessment.tsx` after several weeks of local testing, including Monaco Editor integration, TensorFlow.js biometric proctoring, and anti-cheat focus tracking.
* Built the Stage II Applicants page to allow Job Posters to review completed coding assessments and send final decisions to candidates.
* Added a `SubmissionTestResult` model and endpoints to store and retrieve individual test case outcomes per submission.
* Implemented JWT token expiry, resolved sign-in bugs in the frontend, and tightened the proctoring lock cascade.
* Added backend unit tests and integration tests, and updated `README.md`.
* Added `.env.example` files for both the frontend and backend to document required environment variables.
* Added baseline comparison notebook evaluating TF-IDF, SBERT, and BGE-Large against the custom LoRA model.
* Added References to all the files where Generative AI was used. 