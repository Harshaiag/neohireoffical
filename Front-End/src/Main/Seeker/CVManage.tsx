/**
 * CVManage.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the CV upload panel and active CV indicator
 * - Scaffolding the multipart form upload flow to the S3-backed /upload-cv endpoint
 * - Structuring the CV list fetch and set-active interaction
 */

import { useEffect, useState } from "react";
import Navbar from "./Navbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";

interface UserProfile {
  id: number;
  name: string;
  email: string;
}

interface CVData {
  id: number;
  filename: string;
  file_url: string;
  uploaded_at: string;
}

const CVManage = () => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [uploading, setUploading] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [cvList, setCvList] = useState<CVData[]>([]);
  const [compareList, setCompareList] = useState<number[]>([]);
  const [showCompareModal, setShowCompareModal] = useState<boolean>(false);

  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  useEffect(() => {
    const fetchData = async () => {
      try {
        const idRes = await axios.get(`${apiUrl}/get-userid`, { withCredentials: true });
        const userId = idRes.data.id;
        if (!userId) throw new Error("No User ID found");

        const profileRes = await axios.get(`${apiUrl}/profile`, { params: { id: userId } });
        setUser(profileRes.data);

        const historyRes = await axios.get(`${apiUrl}/my-cvs`, { params: { user_id: userId } });
        setCvList(historyRes.data);

      } catch (err) {
        console.error(err);
        setError("Failed to load user data.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [apiUrl]);

    useEffect(() => {
    document.title = "CV Management | NeoHire";
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (file.type !== "application/pdf") {
        setError("Please select a valid PDF file.");
        setSelectedFile(null);
        return;
      }
      setError(null);
      setSuccessMsg(null);
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !user) return;
    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("user_id", user.id.toString());

    try {
      await axios.post(`${apiUrl}/upload-cv`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setSuccessMsg("CV uploaded successfully!");
      setSelectedFile(null);
      const userId = user.id;
      const historyRes = await axios.get(`${apiUrl}/my-cvs`, { params: { user_id: userId } });
      setCvList(historyRes.data);
    } catch (err) {
      console.error(err);
      setError("Failed to upload CV. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (cvId: number) => {
    if (!confirm("Are you sure you want to delete this CV? This action cannot be undone.")) {
      return;
    }

    try {
      await axios.delete(`${apiUrl}/delete-cv/${cvId}`, {
        params: { user_id: user?.id },
      });

      setCvList((prev) => prev.filter((cv) => cv.id !== cvId));
      setCompareList((prev) => prev.filter((id) => id !== cvId)); 
      setSuccessMsg("CV deleted successfully.");
      
      setTimeout(() => setSuccessMsg(null), 3000);

    } catch (err) {
      console.error(err);
      setError("Failed to delete CV.");
    }
  };

  const toggleCompare = (cvId: number) => {
    if (compareList.includes(cvId)) {
      setCompareList(compareList.filter(id => id !== cvId)); 
    } else {
      if (compareList.length < 2) {
        setCompareList([...compareList, cvId]); 
      } else {
        alert("You can only compare 2 CVs at a time.");
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      <Navbar />
      
      {showCompareModal && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col p-4 animate-fade-in">
          <div className="flex justify-between items-center mb-4 border-b border-gray-700 pb-2">
            <h2 className="text-2xl font-bold text-white">Side-by-Side Comparison</h2>
            <button 
              onClick={() => setShowCompareModal(false)}
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 font-bold"
            >
              Close
            </button>
          </div>
          <div className="grow grid grid-cols-2 gap-4 h-full overflow-hidden">
            {cvList.filter(cv => compareList.includes(cv.id)).map((cv) => (
              <div key={cv.id} className="flex flex-col h-full bg-gray-900 border border-gray-700 rounded-lg">
                <div className="bg-gray-800 p-2 text-center text-white font-semibold border-b border-gray-700">
                  {cv.filename} <span className="text-gray-400 text-xs">({new Date(cv.uploaded_at).toLocaleDateString("en-GB", {
                                                  day: "2-digit",
                                                  month: "long",
                                                  year: "numeric",
                                                })})</span>
                </div>
                <iframe src={cv.file_url} className="w-full h-full" title={cv.filename} />
              </div>
            ))}
          </div>
        </div>
      )}

      <main className="grow flex items-center justify-center px-4 py-10">
        <div className="bg-gray-900 shadow-lg rounded-2xl p-8 w-full max-w-5xl text-center">
          {loading ? (
            <p className="text-white">Loading...</p>
          ) : user ? (
            <>
              <h2 className="text-3xl font-bold text-white mb-2">CV Management</h2>
              <p className="text-gray-400 mb-8">Upload new CVs or compare previous versions.</p>

              {error && <div className="mb-4 text-red-500 bg-red-900/20 p-2 rounded">{error}</div>}
              {successMsg && <div className="mb-4 text-green-500 bg-green-900/20 p-2 rounded">{successMsg}</div>}

              <div className="border-2 border-dashed border-gray-700 rounded-xl p-8 mb-12 flex flex-col items-center hover:border-gray-500 transition-colors">
                <p className="text-gray-300 mb-2">
                    {selectedFile ? selectedFile.name : "Drag & drop PDF here"}
                </p>
                <div className="flex gap-4 mt-2">
                    <label className="cursor-pointer">
                        <span className="px-5 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded font-medium transition-colors">
                            Select File
                        </span>
                        <input type="file" accept="application/pdf" className="hidden" onChange={handleFileChange} />
                    </label>
                    <button
                        onClick={handleUpload}
                        disabled={!selectedFile || uploading}
                        className={`px-5 py-2 rounded font-bold text-white transition-all ${
                            !selectedFile || uploading ? "bg-gray-800 cursor-not-allowed text-gray-500" : "bg-green-600 hover:bg-green-500"
                        }`}
                    >
                        {uploading ? "Uploading..." : "Upload"}
                    </button>
                </div>
              </div>

              <div className="text-left">
                <div className="flex justify-between items-end mb-4">
                  <h3 className="text-xl font-bold text-white">Upload History</h3>
                  {compareList.length === 2 ? (
                      <button 
                        onClick={() => setShowCompareModal(true)}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded font-bold transition-colors animate-pulse"
                      >
                        Compare Selected (2)
                      </button>
                   ) : (
                    <span className="text-gray-500 text-sm">Select exactly 2 to compare</span>
                  )}
                </div>

                <div className="overflow-hidden rounded-lg border border-gray-700">
                  <table className="w-full text-left text-gray-400">
                    <thead className="bg-gray-800 text-gray-200 uppercase text-sm">
                      <tr>
                      {cvList.length > 1 && (<th className="py-3 px-4 w-12 text-center">Compare</th>)}
                        <th className="py-3 px-4">Filename</th>
                        <th className="py-3 px-4">Date Uploaded</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-700 bg-gray-900/50">
                      {cvList.length === 0 ? (
                        <tr>
                            <td colSpan={4} className="py-4 text-center">No CVs found.</td>
                        </tr>
                      ) : (
                        cvList.map((cv) => (
                          <tr key={cv.id} className="hover:bg-gray-800 transition-colors">
                            {cvList.length > 1 && (<td className="py-3 px-4 text-center">
                              <input 
                                type="checkbox" 
                                checked={compareList.includes(cv.id)}
                                onChange={() => toggleCompare(cv.id)}
                                className="w-5 h-5 rounded bg-gray-700 border-gray-600 text-green-500 focus:ring-green-500 cursor-pointer"
                              />
                            </td>)}
                            <td className="py-3 px-4 font-medium text-white">{cv.filename}</td>
                            <td className="py-3 px-4"> {new Date(cv.uploaded_at).toLocaleDateString("en-GB", {
                                                  day: "2-digit",
                                                  month: "long",
                                                  year: "numeric",
                                                })}</td>
                            
                            <td className="py-3 px-4 text-right space-x-4">
                              <a 
                                href={cv.file_url} 
                                target="_blank" 
                                rel="noreferrer"
                                className="text-blue-400 hover:text-blue-300 hover:underline"
                              >
                                View
                              </a>
                              <button 
                                onClick={() => handleDelete(cv.id)}
                                className="text-red-500 hover:text-red-400 hover:underline"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </>
          ) : (
             <p className="text-red-500">User not found. Please log in.</p>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default CVManage;