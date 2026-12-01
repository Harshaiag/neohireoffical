/**
 * Stage1Applicants.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the CV scoring leaderboard table
 * - Scaffolding the hybrid score display, sorting, and shortlist interaction
 * - Structuring the navigation link to Stage 2 for shortlisted candidates
 */

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import PosterNavbar from "./PosterNavbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";

interface Applicant {
  application_id: number;
  candidate_name: string;
  candidate_email: string;
  cv_url: string;
  status: string;
  applied_at: string;
  hybrid_score: number;
  semantic_score: number;
  lexical_purity: number;
}

const Stage1Applicants = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [jobTitle, setJobTitle] = useState("Loading Role...");
  const [isDeleted, setIsDeleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortField, setSortField] = useState<keyof Applicant>("hybrid_score");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [compareList, setCompareList] = useState<number[]>([]);
  const [showCompareModal, setShowCompareModal] = useState<boolean>(false);

  useEffect(() => {
    if (!jobId) {
       setError("No Job ID provided in the URL.");
       setLoading(false);
       return; 
    }

    const fetchApplicants = async () => {
      try {
        const res = await axios.get(`${apiUrl}/jobs/${jobId}/applicants`, { withCredentials: true });
        setApplicants(res.data.applicants);
        setJobTitle(res.data.job_title);
        setIsDeleted(res.data.is_deleted);
      } catch (err) {
        console.error(err);
        setError("Failed to load applicants.");
      } finally {
        setLoading(false);
      }
    };

    fetchApplicants();
  }, [apiUrl, jobId]);

  useEffect(() => {
    document.title = `${jobTitle} Stage I: CV Review | NeoHire`;
  }, [jobTitle]);


  const stage1Applicants = applicants.filter(app => app.status === "pending");
  const showCompare = stage1Applicants.length > 1;

  const handleSort = (field: keyof Applicant) => {
    const order = sortField === field && sortOrder === "desc" ? "asc" : "desc";
    setSortField(field);
    setSortOrder(order);

    const sorted = [...applicants].sort((a, b) => {
      const valA = a[field] ?? 0;
      const valB = b[field] ?? 0;
      if (valA < valB) return order === "asc" ? -1 : 1;
      if (valA > valB) return order === "asc" ? 1 : -1;
      return 0;
    });
    setApplicants(sorted);
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-400 font-bold";
    if (score >= 50) return "text-yellow-400 font-bold";
    return "text-red-400 font-bold";
  };

  const toggleCompare = (appId: number) => {
    if (compareList.includes(appId)) {
      setCompareList(compareList.filter(id => id !== appId)); 
    } else {
      if (compareList.length < 2) {
        setCompareList([...compareList, appId]); 
      } else {
        alert("You can only compare 2 candidates at a time.");
      }
    }
  };

  const handleSendTest = async (applicationId: number) => {
    try {
      await axios.post(`${apiUrl}/applications/${applicationId}/resend-assessment`, {}, { withCredentials: true });
      alert("Assessment email successfully triggered!");
      
      setApplicants((prev) => 
        prev.map(app => 
          app.application_id === applicationId ? { ...app, status: "pending" } : app
        )
      );
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.detail || "Failed to send assessment.");
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col text-white">
      <PosterNavbar />
      {showCompareModal && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col p-4 animate-fade-in">
          <div className="flex justify-between items-center mb-4 border-b border-gray-700 pb-2">
            <h2 className="text-2xl font-bold text-white">Candidate Comparison: {jobTitle}</h2>
            <button 
              onClick={() => setShowCompareModal(false)}
              className="px-6 py-2 bg-red-600 text-white rounded hover:bg-red-700 font-bold transition-colors"
            >
              Close Comparison
            </button>
          </div>
          <div className="grow grid grid-cols-2 gap-4 h-full overflow-hidden">
            {stage1Applicants.filter(app => compareList.includes(app.application_id)).map((app) => (
              <div key={app.application_id} className="flex flex-col h-full bg-gray-900 border border-gray-700 rounded-lg">
                <div className="bg-gray-800 p-3 flex justify-between items-center border-b border-gray-700">
                  <div>
                    <div className="text-white font-bold text-lg">{app.candidate_name}</div>
                    <div className="text-gray-400 text-xs">{app.candidate_email}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-gray-400 uppercase tracking-wider">Hybrid CV Score</div>
                    <div className={`text-xl ${getScoreColor(app.hybrid_score)}`}>{app.hybrid_score}%</div>
                  </div>
                </div>
                <iframe src={app.cv_url} className="w-full h-full bg-white" title={`CV of ${app.candidate_name}`} />
              </div>
            ))}
          </div>
        </div>
      )}

      <main className="grow px-4 py-10 flex justify-center">
        <div className="w-full max-w-6xl">
          
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">
                Stage I: CV Review <br/>
                <span className="text-[#1DB954]">{jobTitle}</span>
              </h1>
              <div className="flex items-center gap-3">
                <p className="text-gray-400">Review hybrid CV scores and manage candidates pending assessment.</p>
                {isDeleted && (
                  <span className="text-[10px] font-bold bg-gray-800 text-white border border-black-900/50 px-2 py-0.5 rounded uppercase tracking-widest">
                    Archived Pipeline
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-4">
              {compareList.length === 2 && (
                <button 
                  onClick={() => setShowCompareModal(true)}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-6 rounded-lg transition-colors shadow-lg shadow-blue-900/50 animate-pulse"
                >
                  Compare Selected (2)
                </button>
              )}
              <button 
                onClick={() => navigate(`/jobs/${jobId}/stage-2`)}
                className="bg-[#1DB954] hover:bg-green-500 text-black font-bold py-2 px-6 rounded-lg transition-colors shadow-lg shadow-green-900/50"
              >
                View Stage II (Coding Tests) →
              </button>
              <button 
                onClick={() => navigate("/view-applicants")}
                className="bg-gray-800 hover:bg-gray-700 text-white font-bold py-2 px-6 rounded-lg transition-colors border border-gray-700"
              >
                ← Back to Applicant Pipeline
              </button>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-20 text-gray-500">Analysing candidate pool...</div>
          ) : error ? (
            <div className="text-center py-20 text-red-500">{error}</div>
          ) : stage1Applicants.length === 0 ? (
             <div className="bg-gray-900 rounded-xl p-10 text-center border border-gray-800">
                <p className="text-gray-400 text-lg">No candidates are currently in Stage I for this role.</p>
             </div>
          ) : (
            <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-800 text-gray-400 text-sm uppercase cursor-pointer select-none">
                      { showCompare && (<th className="p-4 border-b border-gray-700 w-12 text-center">Compare</th>) }
                      <th className="p-4 border-b border-gray-700">Candidate</th>
                      <th className="p-4 border-b border-gray-700 hover:text-white transition-colors" onClick={() => handleSort("applied_at")}>
                        Applied {sortField === "applied_at" && (sortOrder === "desc" ? "↓" : "↑")}
                      </th>
                      <th className="p-4 border-b border-gray-700 text-center hover:text-white transition-colors" onClick={() => handleSort("hybrid_score")}>
                        Hybrid CV Score {sortField === "hybrid_score" && (sortOrder === "desc" ? "↓" : "↑")}
                      </th>
                      <th className="p-4 border-b border-gray-700 text-center hover:text-white transition-colors" onClick={() => handleSort("semantic_score")}>
                        Semantic {sortField === "semantic_score" && (sortOrder === "desc" ? "↓" : "↑")}
                      </th>
                      <th className="p-4 border-b border-gray-700 text-center">Status</th>
                      <th className="p-4 border-b border-gray-700 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {stage1Applicants.map((app) => (
                      <tr key={app.application_id} className={`transition-colors ${compareList.includes(app.application_id) ? "bg-blue-900/10" : "hover:bg-gray-800/50"}`}>
                        {showCompare && (
                          <td className="p-4 text-center">
                            <input 
                              type="checkbox" 
                              checked={compareList.includes(app.application_id)}
                              onChange={() => toggleCompare(app.application_id)}
                              className="w-5 h-5 rounded bg-gray-700 border-gray-600 text-blue-500 focus:ring-blue-500 cursor-pointer"
                            />
                          </td>
                        )}
                        <td className="p-4">
                          <div className="font-bold text-white">{app.candidate_name}</div>
                          <div className="text-sm text-gray-500">{app.candidate_email}</div>
                        </td>
                        <td className="p-4 text-gray-400 text-sm">
                           {new Date(app.applied_at).toLocaleDateString("en-GB")}
                        </td>
                        <td className="p-4 text-center text-lg">
                          <span className={getScoreColor(app.hybrid_score)}>
                            {app.hybrid_score ? `${app.hybrid_score}%` : "N/A"}
                          </span>
                        </td>
                        <td className="p-4 text-center text-sm text-gray-400">
                          {app.semantic_score ? `${app.semantic_score}%` : "N/A"}
                        </td>
                        <td className="p-4 text-center">
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border border-yellow-800 bg-yellow-900/20 text-yellow-400">
                            {app.status}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end items-center gap-4">
                            <a 
                              href={app.cv_url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-blue-400 hover:text-blue-300 text-sm font-medium transition-colors"
                            >
                              View CV
                            </a>
                            
                            <button 
                              onClick={() => handleSendTest(app.application_id)}
                              disabled={isDeleted}
                              className={`text-sm font-medium transition-colors ${isDeleted ? "text-gray-600 cursor-not-allowed" : "text-[#1DB954] hover:text-green-400"}`}
                              title={isDeleted ? "Cannot invite to a closed job" : "Resend Assessment Email"}
                            >
                              Resend Test Invite
                            </button>

                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Stage1Applicants;