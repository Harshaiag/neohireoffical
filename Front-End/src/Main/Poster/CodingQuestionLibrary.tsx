/**
 * CodingQuestionLibrary.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the question library table layout
 * - Scaffolding the question list fetch and delete interaction patterns
 */

import { useEffect, useState } from "react";
import PosterNavbar from "./PosterNavbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";
import { useNavigate } from "react-router-dom";

interface CodingQuestion {
  id: number;
  title: string;
  description: string;
  difficulty: string;
  topic: string;
  source: string;
}

const CodingQuestionLibrary = () => {
  const [questions, setQuestions] = useState<CodingQuestion[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"library" | "my_questions">("library");
  const [userId, setUserId] = useState<number | null>(null);

  const apiUrl = import.meta.env.VITE_API_BASE_URL;
  const navigate = useNavigate();

  useEffect(() => {
    const fetchQuestions = async () => {
      setLoading(true);
      try {
        let currentUserId = userId;
        if (activeTab === "my_questions" && !currentUserId) {
          const idRes = await axios.get(`${apiUrl}/get-userid`, { withCredentials: true });
          currentUserId = idRes.data.id;
          setUserId(currentUserId);
        }

        const endpoint = activeTab === "library"
          ? `${apiUrl}/coding-questions/public`
          : `${apiUrl}/coding-questions/me?user_id=${currentUserId}`;

        const res = await axios.get(endpoint, { withCredentials: true });
        setQuestions(res.data);
      } catch (err) {
        console.error(err);
        setError("Failed to load questions.");
      } finally {
        setLoading(false);
      }
    };

    fetchQuestions();
    document.title = "Coding Question Library | NeoHire";
  }, [apiUrl, activeTab, userId]);

  const filteredQuestions = questions.filter((q) =>
    q.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (q.topic && q.topic.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (q.description && q.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (q.source && q.source.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty.toLowerCase()) {
      case "easy": return "text-green-400 border-green-800/50 bg-green-900/20";
      case "medium": return "text-yellow-400 border-yellow-800/50 bg-yellow-900/20";
      case "hard": return "text-red-400 border-red-800/50 bg-red-900/20";
      default: return "text-gray-400 border-gray-700/50 bg-gray-800/50";
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col text-white">
      <PosterNavbar />

      <main className="grow px-4 py-10 flex flex-col items-center">
        <div className="w-full max-w-6xl">
          <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-[#1DB954]">Coding Question Library</h1>
              <p className="text-gray-400">Browse and manage coding questions for your assessments.</p>
            </div>
            
            <div className="flex gap-4 w-full md:w-auto">
              <div className="relative w-full md:w-80">
                <input
                  type="text"
                  placeholder="Search by title or topic..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg py-3 px-4 pl-10 text-white focus:border-[#1DB954] focus:outline-none transition-colors"
                />
                <svg className="w-5 h-5 absolute left-3 top-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>

              <button 
                onClick={() => navigate("/create-question")}
                className="bg-white hover:bg-gray-200 text-black font-bold py-2 px-6 rounded-lg transition-colors whitespace-nowrap"
              >
                + Create Custom
              </button>
            </div>
          </div>
          <div className="flex gap-6 mb-8 border-b border-gray-800 pb-2">
            <button 
              onClick={() => setActiveTab("library")}
              className={`pb-2 font-bold transition-all ${activeTab === "library" ? "text-[#1DB954] border-b-2 border-[#1DB954]" : "text-gray-500 hover:text-gray-300"}`}
            >
              Global Library
            </button>
            <button 
              onClick={() => setActiveTab("my_questions")}
              className={`pb-2 font-bold transition-all ${activeTab === "my_questions" ? "text-[#1DB954] border-b-2 border-[#1DB954]" : "text-gray-500 hover:text-gray-300"}`}
            >
              My Custom Questions
            </button>
          </div>

          {loading ? (
            <div className="text-center py-20 text-gray-500">Loading library...</div>
          ) : error ? (
            <div className="text-center py-20 text-red-500">{error}</div>
          ) : filteredQuestions.length === 0 ? (
            <div className="text-center py-20 bg-gray-900 rounded-xl border border-gray-800">
              <p className="text-gray-400 text-lg">No questions found matching your search.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredQuestions.map((q) => (
                <div 
                  key={q.id} 
                  className="bg-gray-900 border border-gray-800 rounded-xl p-6 hover:border-[#1DB954] hover:shadow-lg hover:shadow-green-900/20 transition-all duration-300 flex flex-col"
                >
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-xl font-bold text-white leading-tight">{q.title}</h3>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-4 text-xs font-bold uppercase tracking-wider">
                    <span className={`px-2 py-1 rounded border ${getDifficultyColor(q.difficulty)}`}>
                      {q.difficulty}
                    </span>
                    {q.topic && (
                      <span className="bg-gray-800/50 text-blue-400 px-2 py-1 rounded border border-blue-900/50">
                        {q.topic}
                      </span>
                    )}
                    {q.source === "custom" && (
                       <span className="bg-purple-900/20 text-purple-400 px-2 py-1 rounded border border-purple-900/50">
                         Custom Made
                       </span>
                    )}
                  </div>

                  <p className="text-gray-400 text-sm line-clamp-3 mb-6 grow">
                    {q.description}
                  </p>

                  <button 
                    className="w-full bg-gray-800 border border-gray-700 text-white font-bold py-2 rounded-lg hover:bg-gray-700 transition-colors mt-auto" 
                    onClick={() => navigate(`/questions/${q.id}`)}
                  >
                    View Details
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default CodingQuestionLibrary;