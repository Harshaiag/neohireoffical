/**
 * CreateCodingQuestion.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the question creation form
 * - Scaffolding the dynamic test case input management (add, remove, edit)
 * - Structuring the form submission and validation flow
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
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

interface TestCase {
  input_data: string;
  expected_output: string;
  is_hidden: boolean;
}

const CreateCodingQuestion = () => {
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [description, setDescription] = useState("");
  const [example, setExample] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  
  const availableLanguages = Object.keys(judge0Stubs);
  const [selectedLangs, setSelectedLangs] = useState<string[]>(["python"]); 
  const [activeLang, setActiveLang] = useState<string>("python");
  const [customCodes, setCustomCodes] = useState<Record<string, string>>({
    python: (judge0Stubs as any)["python"].stub,
  });

  const [testCases, setTestCases] = useState<TestCase[]>([
    { input_data: "", expected_output: "", is_hidden: false }
  ]);

  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);

  useEffect(() => {
    const fetchUserId = async () => {
      const res = await axios.get(`${apiUrl}/get-userid`, { withCredentials: true });
      setUserId(res.data.id);
    };
    fetchUserId();
    document.title = "Create Coding Question | NeoHire";
  }, [apiUrl, navigate]);

const toggleLanguage = (langKey: string) => {
    setSelectedLangs((prev) => {
      if (prev.includes(langKey)) {
        const newLangs = prev.filter((l) => l !== langKey);
        if (activeLang === langKey && newLangs.length > 0) {
            setActiveLang(newLangs[0] || "");
        }
        return newLangs;
      } else {
        if (!customCodes[langKey]) {
          setCustomCodes((codes) => ({ ...codes, [langKey]: (judge0Stubs as any)[langKey].stub }));
        }
        setActiveLang(langKey); 
        
        return [...prev, langKey];
      }
    });
  };

  const handleEditorChange = (value: string | undefined) => {
    if (value !== undefined) {
      setCustomCodes((prev) => ({ ...prev, [activeLang]: value }));
    }
  };

  const addTestCase = () => {
    setTestCases([...testCases, { input_data: "", expected_output: "", is_hidden: true }]);
  };

  const removeTestCase = (index: number) => {
    setTestCases(testCases.filter((_, i) => i !== index));
  };

  const updateTestCase = (index: number, field: keyof TestCase, value: string | boolean) => {
    const updated = [...testCases];
    updated[index] = { ...updated[index], [field]: value };
    setTestCases(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    if (selectedLangs.length === 0) return alert("Please select at least one programming language.");
    if (testCases.length < 5) return alert("Please add at least five test cases.");
    if (!testCases.some(tc => tc.is_hidden)) {
      return alert("Please mark at least five or more test cases as hidden to ensure a fair assessment. Preferably, atleast 15 hidden test cases for evaluation. This prevents candidates from hardcoding solutions based on visible test cases and encourages them to write robust code that can handle a variety of inputs.");
    }

    setLoading(true);

    const payload = {
      title,
      description,
      example,
      difficulty,
      topic,
      is_public: isPublic,
      source: "custom",
      starter_codes: selectedLangs.map((langKey) => ({
        language_id: (judge0Stubs as any)[langKey].language_id,
        language_name: (judge0Stubs as any)[langKey].name,
        code: customCodes[langKey],
      })),
      test_cases: testCases,
    };

    try {
      await axios.post(`${apiUrl}/coding-questions/?user_id=${userId}`, payload, { withCredentials: true });
      alert("Question successfully created!");
      navigate("/coding-library");
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.detail || "Failed to save question.");
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <PosterNavbar />

      <main className="grow px-4 py-10 flex justify-center">
        <form onSubmit={handleSubmit} className="w-full max-w-5xl bg-gray-900 border border-gray-800 rounded-xl p-8 shadow-xl">
          <h1 className="text-3xl font-bold text-[#1DB954] mb-2">Create Custom Coding Question</h1>
          <p className="text-gray-400 mb-8">Design a coding challenge, configure allowed languages, and set up evaluation test cases.</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div>
              <label className="block text-sm font-bold text-gray-400 mb-2">Question Title</label>
              <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded p-3 text-white focus:border-[#1DB954] focus:outline-none" placeholder="e.g., Two Sum" />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-400 mb-2">Topic</label>
              <input required type="text" value={topic} onChange={(e) => setTopic(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded p-3 text-white focus:border-[#1DB954] focus:outline-none" placeholder="e.g., Arrays, Graphs, Strings" />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-400 mb-2">Difficulty</label>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded p-3 text-white focus:border-[#1DB954] focus:outline-none">
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <div className="flex items-center mt-8">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="w-5 h-5 rounded bg-gray-800 border-gray-700 text-[#1DB954] focus:ring-[#1DB954]" id="isPublic" />
              <label htmlFor="isPublic" className="ml-3 font-bold text-gray-300 cursor-pointer">Make available to Global Library</label>
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-sm font-bold text-gray-400 mb-2">Problem Statement</label>
            <textarea required value={description} onChange={(e) => setDescription(e.target.value)} rows={6} className="w-full bg-gray-800 border border-gray-700 rounded p-3 text-white focus:border-[#1DB954] focus:outline-none" placeholder="Describe the problem, input constraints, and goals..." />
          </div>

          <div className="mb-10">
            <label className="block text-sm font-bold text-gray-400 mb-2">Example (Input / Output)</label>
            <textarea 
              value={example} 
              onChange={(e) => setExample(e.target.value)} 
              rows={4} 
              className="w-full bg-gray-950 border border-gray-700 rounded p-3 text-green-400 focus:border-[#1DB954] focus:outline-none font-mono text-sm" 
              placeholder="Input: 3&#10;Output: hello world" 
            />
            <p className="text-xs text-gray-500 mt-2">Optional. Use this to show the candidate exactly how the data will be formatted.</p>
          </div>

          <hr className="border-gray-800 mb-10" />

          <div className="mb-10">
            <h2 className="text-xl font-bold text-white mb-2">Configure Allowed Languages</h2>
            <p className="text-sm text-gray-400 mb-4">Select the languages candidates can use. Edit the starter code for each language if you need to provide custom parsing logic or data structures. You can unclick to remove a language.</p>
            
            <div className="flex flex-wrap gap-3 mb-6 bg-gray-950 p-4 rounded-lg border border-gray-800 h-40 overflow-y-auto">
              {availableLanguages.map((langKey) => (
                <label key={langKey} className={`flex items-center gap-2 px-3 py-1.5 rounded-full border cursor-pointer transition-colors ${selectedLangs.includes(langKey) ? 'bg-[#1DB954]/20 border-[#1DB954] text-[#1DB954]' : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700'}`}>
                  <input type="checkbox" className="hidden" checked={selectedLangs.includes(langKey)} onChange={() => toggleLanguage(langKey)} />
                  <span className="text-sm font-bold capitalize">{langKey}</span>
                </label>
              ))}
            </div>

            {selectedLangs.length > 0 && (
              <div className="border border-gray-700 rounded-lg overflow-hidden">
                <div className="flex bg-gray-800 overflow-x-auto border-b border-gray-700">
                  {selectedLangs.map((langKey) => (
                    <button key={langKey} type="button" onClick={() => setActiveLang(langKey)} className={`px-4 py-2 text-sm font-bold capitalize whitespace-nowrap transition-colors ${activeLang === langKey ? 'bg-gray-900 text-[#1DB954] border-t-2 border-[#1DB954]' : 'text-gray-400 hover:bg-gray-700'}`}>
                      {langKey}
                    </button>
                  ))}
                </div>
                <div className="h-80">
                  <Editor
                    height="100%"
                    language={(judge0Stubs as any)[activeLang]?.monaco_language}
                    theme="vs-dark"
                    value={customCodes[activeLang]}
                    onChange={handleEditorChange}
                    options={{ minimap: { enabled: false }, fontSize: 14 }}
                  />
                </div>
              </div>
            )}
          </div>

          <hr className="border-gray-800 mb-10" />

          <div className="mb-10">
            <div className="flex justify-between items-end mb-4">
              <div>
                <h2 className="text-xl font-bold text-white mb-1">Evaluation Test Cases</h2>
                <p className="text-sm text-gray-400">Use Standard Input/Output formats (no code, just raw text strings).</p>
              </div>
              <button type="button" onClick={addTestCase} className="bg-gray-800 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded border border-gray-600 transition-colors text-sm">
                + Add Test Case
              </button>
            </div>

            <div className="space-y-4">
              {testCases.map((tc, index) => (
                <div key={index} className="bg-gray-950 border border-gray-800 p-4 rounded-lg relative flex flex-col md:flex-row gap-4 items-start">
                  <div className="w-full md:w-5/12">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Standard Input (STDIN)</label>
                    <textarea value={tc.input_data} onChange={(e) => updateTestCase(index, "input_data", e.target.value)} rows={3} className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-white text-sm font-mono focus:border-blue-500 focus:outline-none" placeholder="e.g., 2 3\n3" />
                  </div>
                  <div className="w-full md:w-5/12">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Expected Output (STDOUT)</label>
                    <textarea value={tc.expected_output} onChange={(e) => updateTestCase(index, "expected_output", e.target.value)} rows={3} className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-white text-sm font-mono focus:border-green-500 focus:outline-none" placeholder="e.g., 5" />
                  </div>
                  <div className="w-full md:w-2/12 flex flex-col gap-4 mt-6">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={tc.is_hidden} onChange={(e) => updateTestCase(index, "is_hidden", e.target.checked)} className="rounded bg-gray-800 border-gray-700 text-purple-500" />
                      <span className="text-sm text-gray-400 font-bold">Hidden Test</span>
                    </label>
                    {testCases.length > 1 && (
                      <button type="button" onClick={() => removeTestCase(index)} className="text-red-500 hover:text-red-400 text-sm font-bold text-left">Remove</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <button type="submit" disabled={loading} className="bg-[#1DB954] hover:bg-green-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-black font-bold py-3 px-10 rounded-lg text-lg transition-transform transform hover:scale-105 shadow-lg shadow-green-900/20">
              {loading ? "Saving Question..." : "Save Question"}
            </button>
          </div>
        </form>
      </main>

      <Footer />
    </div>
  );
};

export default CreateCodingQuestion;