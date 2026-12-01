/**
 * ApplyJob.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the application form and CV selection panel
 * - Scaffolding the multi-step screening question flow and CV picker
 * - Structuring the application submission payload including verified skills
 */

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "../Footer";
import axios from "axios";

interface ScreeningQuestion {
  id: number;
  question_text: string;
  expected_answer: boolean;
}

interface JobSummary {
  id: number;
  title: string;
  company_name: string;
  is_active: boolean;
  screening_questions?: ScreeningQuestion[]; 
}

interface CV {
  id: number;
  filename: string;
  uploaded_at: string;
  file_url: string;
}

interface ExtractedSkill {
  skill: string;
  found_as: string;
}

const ApplyJob = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const [userId, setUserId] = useState<number | null>(null);
  const [job, setJob] = useState<JobSummary | null>(null);
  const [cvs, setCvs] = useState<CV[]>([]);
  const [selectedCvId, setSelectedCvId] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isDisqualified, setIsDisqualified] = useState(false);

  const [applicationStep, setApplicationStep] = useState<1 | 2>(1);
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [extractedSkills, setExtractedSkills] = useState<ExtractedSkill[]>([]);
  const [customSkillInput, setCustomSkillInput] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const userRes = await axios.get(`${apiUrl}/get-userid`, { withCredentials: true });
        const uId = userRes.data.id;
        setUserId(uId);

        const jobRes = await axios.get(`${apiUrl}/jobs/${id}`);
        setJob(jobRes.data);

        const cvRes = await axios.get(`${apiUrl}/my-cvs`, { params: { user_id: uId } });
        setCvs(cvRes.data);

      } catch (err: any) {
        console.error(err);
        setError(err.response?.data?.detail || "Failed to load application data.");
      } finally {
        setLoading(false);
      }
    };
    document.title = "Apply for Job | NeoHire";
    if (id) fetchData();
  }, [id, apiUrl]);

  const handleAnswerChange = (questionId: number, answer: boolean) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
  };

  const handleProceedToSkills = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !selectedCvId || !job) return;

    if (job.screening_questions && job.screening_questions.length > 0) {
      for (const q of job.screening_questions) {
        if (answers[q.id] !== q.expected_answer) {
          setIsDisqualified(true);
          return;
        }
      }
    }

    setExtracting(true);
    setError(null);

    try {
      const res = await axios.get(`${apiUrl}/extract-cv-skills/${selectedCvId}?job_id=${id}`);
      setExtractedSkills(res.data.skills || []);
      setApplicationStep(2);
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || "Failed to extract skills from CV. Please try again.");
    } finally {
      setExtracting(false);
    }
  };

  const handleAddCustomSkill = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customSkillInput.trim();
    if (trimmed !== "") {
      if (!extractedSkills.some(s => s.skill.toLowerCase() === trimmed.toLowerCase())) {
        setExtractedSkills([...extractedSkills, { skill: trimmed, found_as: "User Added" }]);
      }
      setCustomSkillInput("");
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setExtractedSkills(extractedSkills.filter(s => s.skill !== skillToRemove));
  };

  const handleFinalSubmit = async () => {
    if (!userId || !selectedCvId || !job) return;

    setSubmitting(true);
    setError(null);

    try {
      await axios.post(`${apiUrl}/apply/${id}`, {
        seeker_id: userId,
        job_id: job.id,
        cv_id: selectedCvId,
        verified_skills: extractedSkills.map(s => s.skill)
      });

      setSuccess(true);

      setTimeout(() => {
        navigate("/dashboard");
      }, 1500);

    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || "Application failed. You may have already applied.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">
        <div className="animate-pulse">Loading application details...</div>
      </div>
    );
  }

  const renderJobClosed = () => (
    <div className="text-center py-10 bg-red-900/10 border border-red-900/30 rounded-xl animate-fade-in">
      <div className="text-5xl mb-4">⛔</div>
      <h3 className="text-2xl font-bold text-red-500 mb-2">Applications Closed</h3>
      <p className="text-gray-400 mb-8 max-w-md mx-auto">
        Sorry, this job listing is no longer accepting new applications.
      </p>
      <button onClick={() => navigate("/jobs")} className="px-8 py-3 bg-gray-800 hover:bg-gray-700 rounded-full text-white font-medium transition-colors border border-gray-700">
        Browse Other Jobs
      </button>
    </div>
  );

  const renderDisqualified = () => (
    <div className="text-center py-10 bg-orange-900/10 border border-orange-900/30 rounded-xl animate-fade-in">
      <div className="text-5xl mb-4">⚠️</div>
      <h3 className="text-2xl font-bold text-orange-500 mb-2">Application Unsuccessful</h3>
      <p className="text-gray-400 mb-8 max-w-md mx-auto">
        Unfortunately, based on your answers to the minimum requirements, we cannot proceed with your application at this time.
      </p>
      <button onClick={() => navigate("/jobs")} className="px-8 py-3 bg-gray-800 hover:bg-gray-700 rounded-full text-white font-medium transition-colors border border-gray-700">
        Browse Other Jobs
      </button>
    </div>
  );

  const allQuestionsAnswered = job?.screening_questions?.every((q) => answers[q.id] !== undefined) ?? true;
  const canProceed = !extracting && selectedCvId !== null && cvs.length > 0 && allQuestionsAnswered;

  const renderApplicationForm = () => (
    <div className="animate-fade-in">
      {applicationStep === 1 && (
        <form onSubmit={handleProceedToSkills}>
          {job?.screening_questions && job.screening_questions.length > 0 && (
            <div className="mb-10 p-6 bg-gray-950/50 border border-gray-800 rounded-xl">
              <h3 className="text-lg font-semibold mb-4 text-white">Minimum Requirements</h3>
              <p className="text-sm text-gray-400 mb-6 border-b border-gray-800 pb-4">
                The employer has specified minimum requirements for this role. Please answer the following:
              </p>
              
              <div className="space-y-6">
                {job.screening_questions.map((q, index) => (
                  <div key={q.id}>
                    <p className="text-sm font-medium text-gray-200 mb-3">
                      {index + 1}. {q.question_text}
                    </p>
                    <div className="flex gap-4">
                      <label className={`flex-1 flex items-center justify-center p-3 rounded-lg border cursor-pointer transition-all ${
                        answers[q.id] === true 
                          ? "bg-[#1DB954]/10 border-[#1DB954] text-[#1DB954]" 
                          : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500"
                      }`}>
                        <input
                          type="radio"
                          name={`question_${q.id}`}
                          className="hidden"
                          onChange={() => handleAnswerChange(q.id, true)}
                        />
                        <span className="font-semibold">Yes</span>
                      </label>
                      
                      <label className={`flex-1 flex items-center justify-center p-3 rounded-lg border cursor-pointer transition-all ${
                        answers[q.id] === false 
                          ? "bg-red-500/10 border-red-500 text-red-500" 
                          : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500"
                      }`}>
                        <input
                          type="radio"
                          name={`question_${q.id}`}
                          className="hidden"
                          onChange={() => handleAnswerChange(q.id, false)}
                        />
                        <span className="font-semibold">No</span>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <h3 className="text-lg font-semibold mb-6 border-b border-gray-800 pb-2 text-gray-300">
            Select a Resume to Submit
          </h3>

          {cvs.length === 0 ? (
            <div className="text-center py-10 border-2 border-dashed border-gray-700 rounded-xl bg-gray-800/30">
              <p className="text-gray-400 mb-4">You haven't uploaded any CVs yet.</p>
              <button type="button" onClick={() => navigate("/cv-manage")} className="text-[#1DB954] font-bold hover:underline">
                Upload a CV first →
              </button>
            </div>
          ) : (
            <div className="space-y-4 mb-8">
              {cvs.map((cv) => (
                <label
                  key={cv.id}
                  className={`flex items-center p-4 rounded-xl border cursor-pointer transition-all duration-200 group ${
                    selectedCvId === cv.id
                      ? "bg-[#1DB954]/10 border-[#1DB954] shadow-lg shadow-green-900/20"
                      : "bg-gray-800 border-gray-700 hover:border-gray-500"
                  }`}
                >
                  <input type="radio" name="cv_selection" value={cv.id} checked={selectedCvId === cv.id} onChange={() => setSelectedCvId(cv.id)} className="hidden" />
                  <div className={`w-5 h-5 rounded-full border flex items-center justify-center mr-4 transition-colors ${
                      selectedCvId === cv.id ? "border-[#1DB954]" : "border-gray-500 group-hover:border-gray-400"
                    }`}>
                    {selectedCvId === cv.id && <div className="w-2.5 h-2.5 rounded-full bg-[#1DB954]" />}
                  </div>
                  <div className="grow">
                    <div className="font-semibold text-white">{cv.filename}</div>
                    <div className="text-xs text-gray-400 mt-0.5">Uploaded on {new Date(cv.uploaded_at).toLocaleDateString()}</div>
                  </div>
                  <a href={cv.file_url} target="_blank" rel="noreferrer" className="text-xs font-medium text-gray-500 hover:text-white underline p-2 z-10 transition-colors" onClick={(e) => e.stopPropagation()}>
                    Preview PDF
                  </a>
                </label>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={!canProceed}
            className={`w-full py-4 rounded-full font-bold text-lg transition-all ${
              !canProceed ? "bg-gray-700 text-gray-500 cursor-not-allowed" : "bg-[#1DB954] hover:bg-green-400 text-black shadow-lg shadow-green-900/50 hover:scale-[1.02]"
            }`}
          >
            {extracting ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5 text-black" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
                Scanning CV...
              </span>
            ) : (
              "Scan CV & Continue"
            )}
          </button>
        </form>
      )}
      {applicationStep === 2 && (
        <div className="animate-fade-in">
          <div className="mb-6">
            <h3 className="text-xl font-bold text-white mb-2">Verify Your Technical Profile</h3>
            <p className="text-sm text-gray-400">
              Our system extracted the following core skills from your CV. To ensure a fair evaluation, please review them. You can remove incorrect skills or add any core technologies (like specific frameworks) that might have been missed.
            </p>
          </div>

          <div className="bg-gray-950/50 border border-gray-800 p-6 rounded-xl mb-8">
            <div className="flex flex-wrap gap-3 min-h-15 items-start">
              {extractedSkills.map((s, i) => (
                <div key={i} className="flex items-center gap-2 bg-gray-800 text-[#1DB954] px-3 py-1.5 rounded-full text-sm border border-gray-700 shadow-sm">
                  <span className="font-medium">{s.skill}</span>
                  <button 
                    type="button" 
                    onClick={() => handleRemoveSkill(s.skill)} 
                    className="text-gray-400 hover:text-red-400 transition-colors ml-1 focus:outline-none"
                    aria-label="Remove skill"
                  >
                    ✕
                  </button>
                </div>
              ))}
              {extractedSkills.length === 0 && (
                <span className="text-gray-600 italic flex items-center h-full mt-2">No technical skills detected. Please add them manually.</span>
              )}
            </div>

            <div className="mt-6 pt-6 border-t border-gray-800">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Add Missing Skill</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customSkillInput}
                  onChange={(e) => setCustomSkillInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddCustomSkill(e)}
                  placeholder="e.g. React, Spring Boot, AWS..."
                  className="flex-1 bg-gray-900 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] outline-none transition-colors"
                />
                <button 
                  type="button" 
                  onClick={handleAddCustomSkill} 
                  disabled={!customSkillInput.trim()}
                  className="px-6 py-3 bg-gray-800 disabled:opacity-50 hover:bg-gray-700 disabled:hover:bg-gray-800 border border-gray-700 rounded-lg font-semibold text-white transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          <div className="flex gap-4">
            <button 
              type="button" 
              onClick={() => setApplicationStep(1)} 
              className="px-6 py-4 bg-gray-800 hover:bg-gray-700 rounded-full font-medium text-white transition-colors border border-gray-700 whitespace-nowrap"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={handleFinalSubmit}
              disabled={submitting}
              className={`w-full py-4 rounded-full font-bold text-lg transition-all ${
                submitting
                  ? "bg-gray-700 text-gray-500 cursor-not-allowed"
                  : "bg-[#1DB954] hover:bg-green-400 text-black shadow-lg shadow-green-900/50 hover:scale-[1.02]"
              }`}
            >
              {submitting ? "Finalising Application..." : "Submit Application"}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col text-white">
      <Navbar />

      <main className="grow flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-2xl">
          
          <button
            onClick={() => navigate(-1)}
            className="text-gray-400 hover:text-white mb-6 flex items-center gap-2 transition-colors text-sm font-medium"
          >
            ← Cancel and Return
          </button>

          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-2xl relative overflow-hidden">
            
            {success && (
              <div className="absolute inset-0 bg-gray-900/95 backdrop-blur-sm flex flex-col items-center justify-center animate-fade-in z-50">
                <div className="w-24 h-24 bg-green-500/20 rounded-full flex items-center justify-center mb-6 ring-1 ring-green-500/50">
                  <svg className="w-12 h-12 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h2 className="text-3xl font-bold text-white mb-2">Application Sent!</h2>
                <p className="text-gray-400">Your application has been submitted successfully. Check your email for further updates.</p>
              </div>
            )}

            <div className="mb-10 text-center">
              <h2 className="text-gray-500 uppercase text-[10px] font-bold tracking-[0.2em] mb-3">
                APPLYING FOR
              </h2>
              <h1 className="text-3xl font-bold text-white mb-2">{job?.title}</h1>
              <p className="text-[#1DB954] text-lg font-medium">{job?.company_name}</p>
            </div>

            {error && (
              <div className="bg-red-900/20 border border-red-800/50 text-red-400 p-4 rounded-lg mb-8 text-center text-sm flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                {error}
              </div>
            )}

            {!job?.is_active 
              ? renderJobClosed() 
              : isDisqualified 
                ? renderDisqualified() 
                : renderApplicationForm()}
            
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ApplyJob;