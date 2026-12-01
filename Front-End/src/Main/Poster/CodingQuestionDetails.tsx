/**
 * CodingQuestionDetails.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the question detail and test case editor layout
 * - Scaffolding the fetch and update patterns for individual question records
 * - Structuring the dynamic test case add/remove/edit interface
 */

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import Editor from "@monaco-editor/react";
import PosterNavbar from "./PosterNavbar.tsx";
import Footer from "../Footer.tsx";

/** * This JSON file contains starter code (stubs) for 28 programming languages.
 * It is used to populate the Monaco Editor with default boilerplate code 
 * when a Job Poster selects a language for a custom coding question.
 * * The data was compiled and created using the official Judge0 API documentation 
 * (which provides the accurate language_ids), 
 * the Monaco Editor language mappings from the monaco-languages package (http://github.com/microsoft/monaco-editor/tree/main/src/languages) 
 * Note: Some languages doesn't have official Monaco support, so the closest available syntax highlighting is used instead (e.g., "fsharp" for Haskell).
 * Generative AI (for validating code correctness),
 * and the Official Documentation of their respective languages (Standard Input/Output).
 */

import judge0Stubs from "../../assets/judge0_starter_code.json";

interface StarterCode {
  language_id: number;
  language_name: string;
  code: string;
}

interface TestCase {
  input_data: string;
  expected_output: string;
  is_hidden: boolean;
}

interface QuestionDetails {
  id: number;
  title: string;
  description: string;
  example: string | null;
  difficulty: string;
  topic: string;
  is_public: boolean;
  source: string;
  starter_codes: StarterCode[];
  test_cases: TestCase[];
}

const CodingQuestionDetails = () => {
  const { questionId } = useParams<{ questionId: string }>();
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const [question, setQuestion] = useState<QuestionDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeLang, setActiveLang] = useState<string>("");

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const idRes = await axios.get(`${apiUrl}/get-userid`, { withCredentials: true });
        const currentUserId = idRes.data.id;
        const res = await axios.get(`${apiUrl}/coding-questions/${questionId}?user_id=${currentUserId}`, { withCredentials: true });
        setQuestion(res.data);

        if (res.data.starter_codes && res.data.starter_codes.length > 0) {
          setActiveLang(res.data.starter_codes[0].language_name);
        }
      } catch (err: any) {
        console.error(err);
        if (err.response?.status === 403) {
            setError("You do not have permission to view this private question.");
        } else {
            setError("Failed to load question details.");
        }
      } finally {
        setLoading(false);
      }
    };

    if (questionId) fetchDetails();
  }, [apiUrl, questionId]);

  useEffect(() => {
    if (question?.title) {
      document.title = `Coding Question: ${question.title} | NeoHire`;
    } else {
      document.title = "Loading Question... | NeoHire";
    }
  }, [question]);

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty?.toLowerCase()) {
      case "easy": return "text-green-400 border-green-800/50 bg-green-900/20";
      case "medium": return "text-yellow-400 border-yellow-800/50 bg-yellow-900/20";
      case "hard": return "text-red-400 border-red-800/50 bg-red-900/20";
      default: return "text-gray-400 border-gray-700/50 bg-gray-800/50";
    }
  };

  if (loading) return <div className="min-h-screen bg-gray-950 flex justify-center items-center text-white">Loading details...</div>;
  if (error || !question) return <div className="min-h-screen bg-gray-950 flex justify-center items-center text-red-500">{error || "Not found"}</div>;

  const activeCodeObj = question.starter_codes.find(sc => sc.language_name === activeLang);

  const getMonacoLanguageFromDisplayName = (displayName: string): string => {
    const stubKey = Object.keys(judge0Stubs).find(
      (key) => (judge0Stubs as any)[key].name === displayName
    );
    return stubKey ? (judge0Stubs as any)[stubKey].monaco_language : "plaintext";
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <PosterNavbar />

      <main className="grow px-4 py-10 flex justify-center">
        <div className="w-full max-w-5xl">
          
          <button 
            onClick={() => navigate("/coding-library")}
            className="text-gray-400 hover:text-white transition-colors mb-6 flex items-center gap-2 text-sm font-bold"
          >
            ← Back to Library
          </button>

          <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 shadow-xl">
            <div className="flex flex-col md:flex-row justify-between items-start mb-6 gap-4">
              <div>
                <h1 className="text-3xl font-bold text-white mb-3">{question.title}</h1>
                <div className="flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wider">
                  <span className={`px-3 py-1 rounded border ${getDifficultyColor(question.difficulty)}`}>
                    {question.difficulty}
                  </span>
                  {question.topic && (
                    <span className="bg-gray-800/50 text-blue-400 px-3 py-1 rounded border border-blue-900/50">
                      {question.topic}
                    </span>
                  )}
                  {question.source === "custom" && (
                    <span className="bg-purple-900/20 text-purple-400 px-3 py-1 rounded border border-purple-900/50">
                      Custom Built
                    </span>
                  )}
                  {question.is_public ? (
                    <span className="bg-gray-800/50 text-gray-400 px-3 py-1 rounded border border-gray-700/50">Public</span>
                  ) : (
                    <span className="bg-red-900/20 text-red-400 px-3 py-1 rounded border border-red-900/50">Private</span>
                  )}
                </div>
              </div>
            </div>

            <hr className="border-gray-800 mb-8" />
            <div className="mb-10">
              <h2 className="text-xl font-bold text-white mb-4">Problem Statement</h2>
              <div className="bg-gray-950 border border-gray-800 p-6 rounded-lg text-gray-300 whitespace-pre-wrap leading-relaxed">
                {question.description}
              </div>
            </div>

            {question.example && (
              <div className="mb-10">
                <h2 className="text-xl font-bold text-white mb-4">Example Input/Output</h2>
                <div className="bg-gray-950 border border-gray-800 p-6 rounded-lg text-green-400 font-mono text-sm whitespace-pre-wrap">
                  {question.example}
                </div>
              </div>
            )}

            <hr className="border-gray-800 mb-10" />

            <div className="mb-10">
              <h2 className="text-xl font-bold text-white mb-2">Configured Languages</h2>
              <p className="text-sm text-gray-400 mb-4">This preview shows the exact starter code the candidate will see.</p>
              
              {question.starter_codes.length > 0 ? (
                <div className="border border-gray-700 rounded-lg overflow-hidden">
                  <div className="flex bg-gray-800 overflow-x-auto border-b border-gray-700">
                    {question.starter_codes.map((sc) => (
                      <button 
                        key={sc.language_name} 
                        type="button" 
                        onClick={() => setActiveLang(sc.language_name)} 
                        className={`px-4 py-2 text-sm font-bold capitalize whitespace-nowrap transition-colors ${activeLang === sc.language_name ? 'bg-gray-900 text-[#1DB954] border-t-2 border-[#1DB954]' : 'text-gray-400 hover:bg-gray-700'}`}
                      >
                        {sc.language_name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                  <div className="h-80">
                    {activeCodeObj && (
                      <Editor
                        height="100%"
                        language={getMonacoLanguageFromDisplayName(activeLang)}
                        theme="vs-dark"
                        value={activeCodeObj.code}
                        options={{ 
                          minimap: { enabled: false }, 
                          fontSize: 14,
                          readOnly: true
                        }}
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-gray-950 p-4 rounded text-gray-500 italic">No languages configured.</div>
              )}
            </div>

            <hr className="border-gray-800 mb-10" />

            <div>
              <h2 className="text-xl font-bold text-white mb-4">Evaluation Test Cases</h2>
              <div className="space-y-4">
                {question.test_cases.map((tc, idx) => (
                  <div key={idx} className="bg-gray-950 border border-gray-800 p-4 rounded-lg flex flex-col md:flex-row gap-4 relative">
                    {tc.is_hidden && (
                      <span className="absolute top-2 right-2 text-xs font-bold bg-purple-900/40 text-purple-400 px-2 py-1 rounded">Hidden</span>
                    )}
                    <div className="w-full md:w-1/2">
                      <div className="text-xs font-bold text-gray-500 uppercase mb-1">STDIN</div>
                      <div className="bg-gray-900 border border-gray-800 p-3 rounded font-mono text-sm text-green-400 whitespace-pre-wrap">
                        {tc.input_data}
                      </div>
                    </div>
                    <div className="w-full md:w-1/2">
                      <div className="text-xs font-bold text-gray-500 uppercase mb-1">STDOUT</div>
                      <div className="bg-gray-900 border border-gray-800 p-3 rounded font-mono text-sm text-green-400 whitespace-pre-wrap">
                        {tc.expected_output}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default CodingQuestionDetails;