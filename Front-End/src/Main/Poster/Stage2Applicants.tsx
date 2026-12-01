/**
 * Stage2Applicants.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the assessment results table
 * - Scaffolding the useMemo-based sort and filter logic for assessment scores
 * - Integrating the DecisionModal component for sending hiring outcome emails
 */

import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import PosterNavbar from "./PosterNavbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";
import DecisionModal from "./DecisionModal";

interface Stage2Applicant {
  application_id: number;
  candidate_name: string;
  candidate_email: string;
  cv_url: string;
  application_status: string;
  hybrid_score: number;
  semantic_score: number;
  lexical_purity: number;
  coding_score: number;
  passed_tests: number;
  total_tests: number;
  proctoring_flags: number;
  assessment_status: string;
  lock_reason: string | null;
}

interface TestResult {
  test_number: number;
  is_hidden: boolean;
  passed: boolean;
  status_text: string;
  input_data: string;
  expected_output: string;
  actual_output: string;
}

interface CodeSubmission {
  question_title: string;
  language: string;
  code: string;
  passed_tests: number;
  total_tests: number;
  test_results: TestResult[];
}

const Stage2Applicants = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const [applicants, setApplicants] = useState<Stage2Applicant[]>([]);
  const [jobTitle, setJobTitle] = useState("Loading Role...");
  const [isDeleted, setIsDeleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [selectedCvApp, setSelectedCvApp] = useState<Stage2Applicant | null>(null);
  const [selectedCodeApp, setSelectedCodeApp] = useState<Stage2Applicant | null>(null);
  const [codeSubmissions, setCodeSubmissions] = useState<CodeSubmission[]>([]);
  const [codeLoading, setCodeLoading] = useState(false);
  
  const [decisionModal, setDecisionModal] = useState<{
    isOpen: boolean;
    applicant: Stage2Applicant | null;
    decisionType: "accepted" | "rejected";
  }>({
    isOpen: false,
    applicant: null,
    decisionType: "accepted"
  });
  
  const [cvWeight, setCvWeight] = useState<number>(37); 

  useEffect(() => {
    if (!jobId) {
       setError("No Job ID provided in the URL.");
       setLoading(false);
       return; 
    }

    const fetchApplicants = async () => {
      try {
        const res = await axios.get(`${apiUrl}/jobs/${jobId}/stage-2-applicants`, { withCredentials: true });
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
    document.title = `${jobTitle} Stage II: Code Review | NeoHire`;
  }, [jobTitle]);

  const sortedApplicants = useMemo(() => {
    return [...applicants].map(app => {
      const cvComponent = (cvWeight / 100) * app.hybrid_score;
      const codeComponent = ((100 - cvWeight) / 100) * app.coding_score;
      const finalScore = parseFloat((cvComponent + codeComponent).toFixed(2));
      return { ...app, final_score: finalScore };
    }).sort((a, b) => (b.final_score as number) - (a.final_score as number));
  }, [applicants, cvWeight]);

  const handleUndoDecision = async (applicationId: number) => {
    try {
      await axios.put(`${apiUrl}/applications/${applicationId}/decision`, {
         status: "assessment_completed",
         custom_message: ""
      });
      setApplicants(prev => 
        prev.map(app => 
          app.application_id === applicationId ? { ...app, application_status: "assessment_completed" } : app
        )
      );
    } catch (err) {
      alert("Failed to undo candidate decision.");
    }
  };

  const handleViewCode = async (app: Stage2Applicant) => {
    setSelectedCodeApp(app);
    setCodeLoading(true);
    try {
      const res = await axios.get(`${apiUrl}/applications/${app.application_id}/code-submissions`);
      setCodeSubmissions(res.data.submissions);
    } catch (err) {
      console.error(err);
      alert("Failed to load code submissions.");
    } finally {
      setCodeLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-500 font-bold";
    if (score >= 50) return "text-yellow-500 font-bold";
    return "text-red-500 font-bold";
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col text-white">
      <PosterNavbar />
      
      {decisionModal.isOpen && decisionModal.applicant && (
        <DecisionModal 
          applicant={decisionModal.applicant}
          decisionType={decisionModal.decisionType}
          apiUrl={apiUrl}
          onClose={() => setDecisionModal({ isOpen: false, applicant: null, decisionType: "accepted" })}
          onSuccess={(appId, status) => {
            setApplicants(prev => 
              prev.map(a => a.application_id === appId ? { ...a, application_status: status } : a)
            );
          }}
        />
      )}

      {selectedCvApp && (
        <div className="fixed inset-0 z-40 bg-black/95 flex flex-col p-4">
          <div className="flex justify-between items-center mb-4 border-b border-gray-800 pb-4">
            <div>
              <h2 className="text-2xl font-bold">{selectedCvApp.candidate_name}'s Profile</h2>
              <p className="text-gray-400 text-sm">{selectedCvApp.candidate_email}</p>
            </div>
            <button 
              onClick={() => setSelectedCvApp(null)}
              className="px-6 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 font-bold transition-colors"
            >
              Close Profile
            </button>
          </div>
          
          <div className="grow flex flex-col lg:flex-row gap-6 h-full overflow-hidden">
            <div className="lg:w-1/3 flex flex-col gap-4">
              <div className="bg-gray-900 rounded-xl p-6">
                <h3 className="text-green-500 font-bold uppercase text-sm mb-6 border-b border-gray-800 pb-2">Stage I: CV Analysis</h3>
                <div className="space-y-6">
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-400">Total Match (Hybrid)</span>
                      <span className={getScoreColor(selectedCvApp.hybrid_score)}>{selectedCvApp.hybrid_score}%</span>
                    </div>
                    <div className="w-full bg-gray-800 rounded-full h-2"><div className="bg-green-500 h-2 rounded-full" style={{width: `${selectedCvApp.hybrid_score}%`}}></div></div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-400">Semantic Meaning Score</span>
                      <span className="text-blue-500 font-bold">{selectedCvApp.semantic_score}%</span>
                    </div>
                    <div className="w-full bg-gray-800 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full" style={{width: `${selectedCvApp.semantic_score}%`}}></div></div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-400">Lexical Purity Score</span>
                      <span className="text-purple-500 font-bold">{selectedCvApp.lexical_purity}%</span>
                    </div>
                    <div className="w-full bg-gray-800 rounded-full h-2"><div className="bg-purple-500 h-2 rounded-full" style={{width: `${selectedCvApp.lexical_purity}%`}}></div></div>
                  </div>
                </div>
              </div>
              
              <div className="bg-gray-900 rounded-xl p-6">
                 <h3 className="text-blue-500 font-bold uppercase text-sm mb-4 border-b border-gray-800 pb-2">Stage II: Code Performance</h3>
                 <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400 text-sm">Tests Passed</span>
                    <span className="font-bold">{selectedCvApp.passed_tests} / {selectedCvApp.total_tests}</span>
                 </div>
                 <div className="flex justify-between items-center">
                    <span className="text-gray-400 text-sm">Proctoring Flags</span>
                    <span className={`font-bold ${selectedCvApp.proctoring_flags > 0 ? "text-yellow-500" : "text-green-500"}`}>{selectedCvApp.proctoring_flags}</span>
                 </div>
              </div>
            </div>

            <div className="lg:w-2/3 h-full bg-gray-900 rounded-xl overflow-hidden">
              <iframe src={selectedCvApp.cv_url} className="w-full h-full bg-white" title={`CV of ${selectedCvApp.candidate_name}`} />
            </div>
          </div>
        </div>
      )}

      {selectedCodeApp && (
        <div className="fixed inset-0 z-40 bg-black/95 flex flex-col p-4">
          <div className="flex justify-between items-center mb-4 border-b border-gray-800 pb-4">
            <div>
              <h2 className="text-2xl font-bold">Code Review: {selectedCodeApp.candidate_name}</h2>
              <p className="text-gray-400 text-sm">Proctoring Flags: <span className={selectedCodeApp.proctoring_flags > 0 ? "text-yellow-500 font-bold" : "text-green-500"}>{selectedCodeApp.proctoring_flags}</span></p>
            </div>
            <button 
              onClick={() => { setSelectedCodeApp(null); setCodeSubmissions([]); }}
              className="px-6 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 font-bold transition-colors"
            >
              Close Code Review
            </button>
          </div>
          
          <div className="grow overflow-y-auto px-2 pb-10">
            {codeLoading ? (
               <div className="text-center text-gray-500 py-20">Fetching execution logs and source code...</div>
            ) : codeSubmissions.length === 0 ? (
               <div className="text-center text-gray-500 py-20">No code submissions found for this candidate.</div>
            ) : (
               <div className="flex flex-col gap-8 max-w-6xl mx-auto">
                 {codeSubmissions.map((sub, idx) => (
                   <div key={idx} className="bg-gray-900 rounded-xl overflow-hidden">
                     
                     <div className="bg-gray-800 px-6 py-4 flex justify-between items-center border-b border-gray-700">
                       <div>
                         <h3 className="text-lg font-bold">{sub.question_title}</h3>
                         <p className="text-xs text-blue-400 font-mono mt-1 uppercase">{sub.language}</p>
                       </div>
                       <div className="text-right">
                          <span className={`text-xl font-bold ${sub.passed_tests === sub.total_tests ? "text-green-500" : sub.passed_tests > 0 ? "text-yellow-500" : "text-red-500"}`}>
                            {sub.passed_tests} / {sub.total_tests}
                          </span>
                          <span className="text-xs text-gray-400 ml-2 uppercase">Passed</span>
                       </div>
                     </div>

                     <div className="flex flex-col lg:flex-row h-full">
                        <div className="lg:w-1/2 p-4 bg-[#1e1e1e] border-r border-gray-800 overflow-x-auto">
                           <pre className="text-sm font-mono text-gray-300">
                             <code>{sub.code || "// No code submitted"}</code>
                           </pre>
                        </div>

                        <div className="lg:w-1/2 p-4 bg-gray-900 overflow-y-auto max-h-125">
                           <h4 className="text-xs font-bold text-gray-500 uppercase mb-4">Test Case Logs</h4>
                           <div className="flex flex-col gap-4">
                             {sub.test_results.map((tr, trIdx) => (
                               <div key={trIdx} className="bg-gray-800/50 rounded border border-gray-700/50 overflow-hidden">
                                 <div className="flex items-center justify-between p-3 border-b border-gray-700/30">
                                   <div className="flex items-center gap-3">
                                     <span className={tr.passed ? "text-green-500" : "text-red-500"}>{tr.passed ? "✓" : "✗"}</span>
                                     <span className="text-sm font-medium">
                                       Test {tr.test_number} {tr.is_hidden && <span className="text-xs text-gray-500 uppercase ml-1">(Hidden)</span>}
                                     </span>
                                   </div>
                                   <span className={`text-xs font-bold uppercase ${tr.passed ? "text-green-500" : "text-red-500"}`}>
                                     {tr.status_text}
                                   </span>
                                 </div>

                                 <div className="p-3 space-y-2 bg-black/20">
                                   <div>
                                     <span className="text-xs text-gray-500 uppercase font-bold">Input</span>
                                     <pre className="text-xs text-gray-400 bg-black/40 p-2 rounded overflow-x-auto mt-1">{tr.input_data}</pre>
                                   </div>
                                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                     <div>
                                       <span className="text-xs text-gray-500 uppercase font-bold">Expected</span>
                                       <pre className="text-xs text-blue-400 bg-black/40 p-2 rounded overflow-x-auto mt-1">{tr.expected_output}</pre>
                                     </div>
                                     <div>
                                       <span className="text-xs text-gray-500 uppercase font-bold">Actual</span>
                                       <pre className={`text-xs bg-black/40 p-2 rounded overflow-x-auto mt-1 ${tr.passed ? "text-green-400" : "text-red-400"}`}>
                                         {tr.actual_output}
                                       </pre>
                                     </div>
                                   </div>
                                 </div>
                               </div>
                             ))}
                           </div>
                        </div>
                     </div>
                   </div>
                 ))}
               </div>
            )}
          </div>
        </div>
      )}

      <main className="grow px-4 py-10 flex justify-center">
        <div className="w-full max-w-7xl">
          
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
            <div>
              <h1 className="text-3xl font-bold mb-2">
                Stage II: Coding & Final Review <br/>
                <span className="text-blue-500">{jobTitle}</span>
              </h1>
              <div className="flex items-center gap-3">
                <p className="text-gray-400">Evaluate proctored coding assessments and make final hiring decisions.</p>
                {isDeleted && (
                  <span className="text-xs font-bold bg-gray-800 text-red-500 px-2 py-1 rounded uppercase">Archived</span>
                )}
              </div>
            </div>
            <button 
              onClick={() => navigate(`/jobs/${jobId}/stage-1`)}
              className="bg-gray-800 hover:bg-gray-700 font-bold py-2 px-6 rounded transition-colors"
            >
              ← Back to Stage I (CVs)
            </button>
          </div>

          {!loading && !error && sortedApplicants.length > 0 && (
            <div className="bg-gray-900 rounded-xl p-8 mb-8">
              <div className="flex flex-col md:flex-row items-center justify-between gap-8">
                <div className="md:w-1/3">
                  <h2 className="text-xl font-bold mb-2">Dynamic Grading Matrix</h2>
                  <p className="text-gray-400 text-sm">Adjust how final scores are calculated (CV match vs Code accuracy).</p>
                </div>
                
                <div className="md:w-2/3 w-full flex flex-col gap-4">
                  <div className="flex justify-between text-sm font-bold uppercase">
                    <span className="text-green-500">CV Match ({cvWeight}%)</span>
                    <span className="text-blue-500">Code Assessment ({100 - cvWeight}%)</span>
                  </div>
                  <input 
                    type="range" 
                    min="0" 
                    max="100" 
                    step="5"
                    value={cvWeight} 
                    onChange={(e) => setCvWeight(Number(e.target.value))}
                    className="w-full h-3 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
                  />
                </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="text-center py-20 text-gray-500">Loading Stage II pipeline...</div>
          ) : error ? (
            <div className="text-center py-20 text-red-500">{error}</div>
          ) : sortedApplicants.length === 0 ? (
             <div className="bg-gray-900 rounded-xl p-10 text-center">
                <p className="text-gray-400 text-lg">No candidates have reached Stage II yet.</p>
             </div>
          ) : (
            <div className="bg-gray-900 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-800 text-gray-400 text-sm uppercase">
                      <th className="p-4 border-b border-gray-700">Candidate</th>
                      <th className="p-4 border-b border-gray-700 text-center">Final Score</th>
                      <th className="p-4 border-b border-gray-700 text-center">Code Tests</th>
                      <th className="p-4 border-b border-gray-700 text-center">Proctoring</th>
                      <th className="p-4 border-b border-gray-700 text-center">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {sortedApplicants.map((app) => (
                      <tr key={app.application_id} className="hover:bg-gray-800/50 transition-colors">
                        <td className="p-4">
                          <div className="font-bold">{app.candidate_name}</div>
                          <div className="text-sm text-gray-500 mb-2">{app.candidate_email}</div>
                          
                          <div className="flex gap-2 items-center">
                             <span className="text-xs bg-green-900/30 text-green-500 px-2 py-1 rounded">CV: {app.hybrid_score}%</span>
                             <span className="text-xs bg-blue-900/30 text-blue-500 px-2 py-1 rounded">Code: {app.coding_score}%</span>
                             
                             <button 
                               onClick={() => setSelectedCvApp(app)}
                               className="ml-2 text-xs text-gray-400 hover:text-white underline transition-colors"
                             >
                               CV Details
                             </button>
                          </div>
                        </td>
                        <td className="p-4 text-center">
                          <div className={`text-3xl ${getScoreColor(app.final_score as number)}`}>
                            {app.final_score}%
                          </div>
                        </td>
                        <td className="p-4 text-center">
                           <div className="text-gray-300 font-bold">{app.passed_tests} / {app.total_tests}</div>
                           <div className="text-xs text-gray-500 mb-2">Passed</div>
                           
                           {app.assessment_status !== "locked" && (
                             <button 
                               onClick={() => handleViewCode(app)}
                               className="text-xs bg-gray-800 hover:bg-gray-700 text-blue-400 px-3 py-1.5 rounded transition-colors uppercase font-bold"
                             >
                               View Code
                             </button>
                           )}
                        </td>
                        <td className="p-4 text-center">
                          {app.assessment_status === "locked" ? (
                            <div className="flex flex-col items-center">
                              <span className="text-xs font-bold uppercase bg-red-900/20 text-red-500 px-3 py-1 rounded-full">Locked</span>
                              <span className="text-[10px] text-red-500 mt-1">{app.lock_reason}</span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center">
                               <span className="text-xs font-bold uppercase bg-gray-800 text-gray-400 px-3 py-1 rounded-full">Completed</span>
                               {app.proctoring_flags > 0 && (
                                  <span className="text-[10px] text-yellow-500 mt-1">{app.proctoring_flags} Warnings</span>
                               )}
                            </div>
                          )}
                        </td>
                        <td className="p-4 text-center align-middle">
                          {app.application_status === "accepted" ? (
                            <div className="flex flex-col items-center gap-2">
                               <span className="text-green-500 font-bold uppercase text-sm border border-green-500/30 px-4 py-2 rounded">Passed</span>
                               {!isDeleted && (
                                 <button onClick={() => handleUndoDecision(app.application_id)} className="text-xs text-gray-500 hover:text-gray-300 underline">Undo</button>
                               )}
                            </div>
                          ) : app.application_status === "rejected" ? (
                            <div className="flex flex-col items-center gap-2">
                               <span className="text-red-500 font-bold uppercase text-sm border border-red-500/30 px-4 py-2 rounded">Rejected</span>
                               {!isDeleted && (
                                 <button onClick={() => handleUndoDecision(app.application_id)} className="text-xs text-gray-500 hover:text-gray-300 underline">Undo</button>
                               )}
                            </div>
                          ) : (
                            <div className="flex justify-center gap-2">
                              <button 
                                onClick={() => setDecisionModal({ isOpen: true, applicant: app, decisionType: "accepted" })}
                                disabled={isDeleted}
                                className={`px-4 py-2 rounded text-sm font-bold transition-colors ${isDeleted ? "bg-gray-800 text-gray-600" : "bg-green-600 hover:bg-green-500 text-white"}`}
                              >
                                Accept
                              </button>
                              <button 
                                onClick={() => setDecisionModal({ isOpen: true, applicant: app, decisionType: "rejected" })}
                                disabled={isDeleted}
                                className={`px-4 py-2 rounded text-sm font-bold transition-colors ${isDeleted ? "bg-gray-800 text-gray-600" : "bg-red-700 hover:bg-red-600 text-white"}`}
                              >
                                Reject
                              </button>
                            </div>
                          )}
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

export default Stage2Applicants;