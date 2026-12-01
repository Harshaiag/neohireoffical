/**
 * CreateJob.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the multi-section job creation form
 * - Scaffolding the dynamic skill tag input using KeyboardEvent (Enter/Backspace)
 * - Structuring the nested screening question state management
 * - Integrating the coding question library selector modal
 */

import { useEffect, useState } from "react";
import { type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import PosterNavbar from "./PosterNavbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";

interface JobFormData {
  title: string;
  company_name: string;
  location: string;
  job_type: string;
  salary_range: string;
  description: string;
  assessment_duration: number;
  required_skills: string[];
}

interface ScreeningQuestion {
  question_text: string;
  expected_answer: boolean;
}

interface CodingQuestion {
  id: number;
  title: string;
  difficulty: string;
  is_mine?: boolean; 
}

const CreateJob = () => {
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const [loadingUser, setLoadingUser] = useState(true);
  const [userId, setUserId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);
  const [skillInput, setSkillInput] = useState("");

  const [formData, setFormData] = useState<JobFormData>({
    title: "",
    company_name: "",
    location: "",
    job_type: "Full-time",
    salary_range: "",
    description: "",
    required_skills: [],
    assessment_duration: 60,
  });

  const [questions, setQuestions] = useState<ScreeningQuestion[]>([]);
  const [libraryQuestions, setLibraryQuestions] = useState<CodingQuestion[]>([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<number[]>([]);
  const [questionSearch, setQuestionSearch] = useState("");

  useEffect(() => {
    const fetchUserAndQuestions = async () => {
      try {
        const idRes = await axios.get(`${apiUrl}/get-userid`, {
          withCredentials: true,
        });
        
        if (idRes.data.id) {
          const currentUserId = idRes.data.id;
          setUserId(currentUserId);
          const [meRes, publicRes] = await Promise.all([
            axios.get(`${apiUrl}/coding-questions/me?user_id=${currentUserId}`, { withCredentials: true }),
            axios.get(`${apiUrl}/coding-questions/public`, { withCredentials: true })
          ]);
          const myQuestions = meRes.data.map((q: any) => ({ ...q, is_mine: true }));
          const publicQuestions = publicRes.data.map((q: any) => ({ ...q, is_mine: false }));
          const mergedMap = new Map<number, CodingQuestion>();
          publicQuestions.forEach((q: CodingQuestion) => mergedMap.set(q.id, q));
          myQuestions.forEach((q: CodingQuestion) => mergedMap.set(q.id, q));
          setLibraryQuestions(Array.from(mergedMap.values()));

        } else {
          setError("User not authenticated.");
        }
      } catch (err) {
        console.error(err);
        setError("Failed to verify user. Please log in.");
      } finally {
        setLoadingUser(false);
      }
    };
    fetchUserAndQuestions();
  }, [apiUrl]);

  useEffect(() => {
    document.title = "Post a Job | NeoHire";
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSkillKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const newSkill = skillInput.trim();
      
      if (newSkill && !formData.required_skills.includes(newSkill)) {
        setFormData({
          ...formData,
          required_skills: [...formData.required_skills, newSkill],
        });
        setSkillInput("");
      }
    }
  };

  const removeSkill = (skillToRemove: string) => {
    setFormData({
      ...formData,
      required_skills: formData.required_skills.filter(s => s !== skillToRemove),
    });
  };

  const addQuestion = () => {
    setQuestions([...questions, { question_text: "", expected_answer: true }]);
  };

  const updateQuestionText = (index: number, text: string) => {
    const updated = [...questions];
    updated[index].question_text = text;
    setQuestions(updated);
  };

  const updateQuestionAnswer = (index: number, answer: boolean) => {
    const updated = [...questions];
    updated[index].expected_answer = answer;
    setQuestions(updated);
  };

  const removeQuestion = (index: number) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const toggleCodingQuestion = (id: number) => {
    setSelectedQuestionIds(prev => 
      prev.includes(id) ? prev.filter(qId => qId !== id) : [...prev, id]
    );
  };

  const filteredLibrary = libraryQuestions.filter(q => 
    q.title.toLowerCase().includes(questionSearch.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    if (formData.required_skills.length === 0) {
      setError("Please add at least one Required Skill for hybrid CV scoring.");
      return;
    }
    if (formData.assessment_duration < 1 || formData.assessment_duration > 480) {
      setError("Assessment duration must be between 1 and 480 minutes.");
      return;
    }

    const validQuestions = questions.filter(q => q.question_text.trim() !== "");

    setSubmitting(true);
    setError(null);

    try {
      await axios.post(`${apiUrl}/create-job`, {
        ...formData,
        poster_id: userId,
        screening_questions: validQuestions,
        coding_question_ids: selectedQuestionIds,
        assessment_duration: parseInt(formData.assessment_duration.toString(), 10)
      });

      setSuccess(true);
      setTimeout(() => navigate("/dashboard"), 2000);
      
    } catch (err) {
      console.error(err);
      setError("Failed to post job. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col text-white">
      <PosterNavbar />
      
      <main className="grow flex items-center justify-center px-4 py-12">
        <div className="bg-gray-900 shadow-xl rounded-2xl p-8 w-full max-w-3xl border border-gray-800">
          
          {loadingUser ? (
            <p className="text-center text-gray-400">Loading...</p>
          ) : !userId ? (
             <div className="text-center text-red-500">
                <p>You must be logged in to post a job.</p>
                <button onClick={() => navigate("/login")} className="mt-4 underline">Go to Login</button>
             </div>
          ) : success ? (
            <div className="text-center py-10 animate-fade-in">
                <div className="text-green-500 text-5xl mb-4">✓</div>
                <h2 className="text-3xl font-bold mb-2">Job Posted!</h2>
                <p className="text-gray-400">Redirecting you to the dashboard...</p>
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-bold mb-2 text-[#1DB954]">Post a New Job</h1>
              <p className="text-gray-400 mb-8">Fill in the details to find your next great hire.</p>

              {error && <div className="bg-red-900/20 text-red-500 p-3 rounded mb-6 border border-red-900">{error}</div>}

              <form onSubmit={handleSubmit} className="space-y-6">
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Job Title *</label>
                    <input
                      type="text"
                      name="title"
                      required
                      value={formData.title}
                      onChange={handleChange}
                      placeholder="e.g. Senior React Developer"
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Company Name *</label>
                    <input
                      type="text"
                      name="company_name"
                      required
                      value={formData.company_name}
                      onChange={handleChange}
                      placeholder="e.g. NeoHire Systems"
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Location *</label>
                    <input
                      type="text"
                      name="location"
                      required
                      value={formData.location}
                      onChange={handleChange}
                      placeholder="e.g. London, UK (Remote)"
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Job Type *</label>
                    <select
                      name="job_type"
                      value={formData.job_type}
                      onChange={handleChange}
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] focus:outline-none transition-colors appearance-none"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Contract">Contract</option>
                      <option value="Freelance">Freelance</option>
                      <option value="Internship">Internship</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1">Salary Range (Optional)</label>
                  <input
                    type="text"
                    name="salary_range"
                    value={formData.salary_range}
                    onChange={handleChange}
                    placeholder="e.g. £40,000 - £60,000 or 'Competitive'"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1">Job Description *</label>
                  <textarea
                    name="description"
                    required
                    rows={6}
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Describe the role, responsibilities, and requirements..."
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] focus:outline-none transition-colors"
                  />
                </div>

                <div className="border border-gray-800 bg-gray-900/50 p-5 rounded-xl">
                  <div className="mb-3">
                    <h3 className="text-lg font-semibold text-white">Required Skills (Hybrid CV Evaluation) *</h3>
                    <p className="text-sm text-gray-400">
                      These core skills establish the baseline for the hybrid CV scoring engine. Candidates will be explicitly scored on their coverage of this list.
                    </p>
                  </div>

                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={handleSkillKeyDown}
                    placeholder="Type a skill and press Enter (e.g. Python, React.js, AWS)..."
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] focus:outline-none transition-colors mb-4"
                  />
                  
                  <div className="flex flex-wrap gap-2">
                    {formData.required_skills.map((skill, index) => (
                      <span 
                        key={index} 
                        className="bg-[#1DB954]/10 text-[#1DB954] border border-[#1DB954]/30 px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-2"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() => removeSkill(skill)}
                          className="text-[#1DB954]/60 hover:text-red-400 transition-colors focus:outline-none"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                    {formData.required_skills.length === 0 && (
                      <span className="text-gray-500 text-sm italic">No skills added yet.</span>
                    )}
                  </div>
                </div>

                <div className="border-t border-gray-800 pt-6 mt-6">
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h3 className="text-xl font-semibold text-white">Stage I: Knockout Questions (Optional)</h3>
                      <p className="text-sm text-gray-400">Add Yes/No questions to automatically filter out unqualified applicants.</p>
                    </div>
                    <button
                      type="button"
                      onClick={addQuestion}
                      className="bg-gray-800 hover:bg-gray-700 text-[#1DB954] border border-gray-700 hover:border-[#1DB954] text-sm px-4 py-2 rounded-lg transition-colors whitespace-nowrap ml-4"
                    >
                      + Add Question
                    </button>
                  </div>

                  <div className="space-y-4">
                    {questions.map((q, index) => (
                      <div key={index} className="flex flex-col md:flex-row gap-4 bg-gray-950/50 p-4 rounded-lg border border-gray-800 relative">
                        <div className="grow">
                          <label className="block text-xs font-medium text-gray-500 mb-1">Question {index + 1}</label>
                          <input
                            type="text"
                            required
                            value={q.question_text}
                            onChange={(e) => updateQuestionText(index, e.target.value)}
                            placeholder="e.g. Are you legally authorised to work in the UK?"
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] focus:outline-none transition-colors"
                          />
                        </div>
                        <div className="w-full md:w-48">
                          <label className="block text-xs font-medium text-gray-500 mb-1">Expected Answer</label>
                          <select
                            value={q.expected_answer ? "true" : "false"}
                            onChange={(e) => updateQuestionAnswer(index, e.target.value === "true")}
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] focus:outline-none transition-colors appearance-none"
                          >
                            <option value="true">Yes</option>
                            <option value="false">No</option>
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeQuestion(index)}
                          className="mt-5 text-gray-500 hover:text-red-500 transition-colors p-2 self-start md:self-center"
                          title="Remove Question"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    {questions.length === 0 && (
                      <div className="text-center p-6 border border-dashed border-gray-800 rounded-lg text-gray-500">
                        No screening questions added. Candidates will not be pre-filtered.
                      </div>
                    )}
                  </div>
                </div>

                <div className="border-t border-gray-800 pt-6 mt-6">
                  <div className="mb-4">
                    <h3 className="text-xl font-semibold text-white">Stage II: Coding Assessments</h3>
                    <p className="text-sm text-gray-400">Attach algorithmic challenges from the Global Library or your custom templates. Also Specify the time of the assessment</p>
                  </div>

                  {selectedQuestionIds.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                      {selectedQuestionIds.map(id => {
                        const q = libraryQuestions.find(lq => lq.id === id);
                        if (!q) return null;
                        return (
                          <span key={id} className="bg-purple-900/20 text-purple-400 border border-purple-900/50 px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-2">
                            {q.title}
                            <button type="button" onClick={() => toggleCodingQuestion(id)} className="text-purple-400/60 hover:text-red-400 transition-colors">
                              ✕
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-400 mb-1">Assessment Duration (minutes) *</label>
                    <p className="text-xs text-gray-500 mb-2">Specify between 1 and 300 minutes (up to 5 hours)</p>
                    <input
                      type="number"
                      name="assessment_duration"
                      value={formData.assessment_duration}
                      onChange={handleChange}
                      placeholder="e.g. 60"
                      required
                      min="1"
                      max="300"
                      step="1"
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-[#1DB954] focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="bg-gray-950/50 border border-gray-800 rounded-lg overflow-hidden">
                    <div className="p-3 border-b border-gray-800 bg-gray-900">
                      <input 
                        type="text" 
                        placeholder="Search for a question..." 
                        value={questionSearch}
                        onChange={(e) => setQuestionSearch(e.target.value)}
                        className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-sm text-white focus:border-[#1DB954] focus:outline-none"
                      />
                    </div>
                    
                    <div className="max-h-48 overflow-y-auto p-2 space-y-1">
                      {filteredLibrary.length > 0 ? (
                        filteredLibrary.map((q) => (
                          <label key={q.id} className={`flex items-center justify-between p-3 rounded cursor-pointer transition-colors ${selectedQuestionIds.includes(q.id) ? "bg-[#1DB954]/10 border border-[#1DB954]/30" : "hover:bg-gray-800 border border-transparent"}`}>
                            <div className="flex items-center gap-3">
                              <input 
                                type="checkbox" 
                                checked={selectedQuestionIds.includes(q.id)}
                                onChange={() => toggleCodingQuestion(q.id)}
                                className="w-4 h-4 rounded bg-gray-800 border-gray-700 text-[#1DB954] focus:ring-[#1DB954]" 
                              />
                              <span className="font-medium text-gray-200">{q.title}</span>
                              {q.is_mine ? (
                                <span className="text-[10px] bg-blue-900/40 text-blue-400 px-2 py-0.5 rounded border border-blue-900/50 ml-2 uppercase tracking-wide">My Question</span>
                              ) : (
                                <span className="text-[10px] bg-gray-800 text-gray-400 px-2 py-0.5 rounded border border-gray-700 ml-2 uppercase tracking-wide">Global Library</span>
                              )}
                            </div>
                            
                            <span className="text-xs text-gray-500 uppercase tracking-wider">{q.difficulty}</span>
                          </label>
                        ))
                      ) : (
                        <div className="p-4 text-center text-sm text-gray-500">
                          {questionSearch ? "No questions match your search." : "Your library is empty. Go to the Assessment Builder to create one."}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-4 pt-6 border-t border-gray-800">
                    <button
                        type="button"
                        onClick={() => navigate("/dashboard")}
                        className="px-6 py-3 rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-semibold transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className={`px-8 py-3 rounded-lg font-bold text-black transition-all ${
                        submitting
                            ? "bg-gray-600 cursor-not-allowed"
                            : "bg-[#1DB954] hover:bg-green-400 shadow-lg shadow-green-900/50"
                        }`}
                    >
                        {submitting ? "Publishing..." : "Publish Job Listing"}
                    </button>
                </div>

              </form>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default CreateJob;