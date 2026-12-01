/**
 * PosterDashboard.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the employer dashboard and statistics cards
 * - Scaffolding the summary metrics fetch and display pattern
 */

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PosterNavbar from "./PosterNavbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";

const JobPosterDashboard = () => {
  const [user, setUser] = useState<string | null>(null);
  const [, setEmail] = useState<string | null>(null);
  const navigate = useNavigate();

  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const usernameResponse = await axios.get(`${apiUrl}/get-username`, {
          withCredentials: true,
        });
        const emailResponse = await axios.get(`${apiUrl}/get-email`, {
          withCredentials: true,
        });

        setUser(usernameResponse.data.name || "Employer");
        setEmail(emailResponse.data.email || "No Email");
      } catch (error) {
        console.error("Failed to fetch user data:", error);
        setUser("User");
      }
    };

    fetchUserData();
  }, [apiUrl]);

  useEffect(() => {
    document.title = "Employer Dashboard | NeoHire";
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <PosterNavbar />

      <div className=" flex flex-col items-center mt-10 px-4 pb-20">
        <div className="w-full max-w-4xl mb-8 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold text-[#1DB954]">
                Employer Portal
            </h1>
            <p className="text-gray-400">Manage your hiring pipeline.</p>
          </div>
          <div className="text-right">
             <span className="text-sm text-gray-500">Logged in as: {user}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 w-full max-w-4xl">
          
          <div className="bg-gray-900 p-8 rounded-2xl shadow-lg border border-gray-800 hover:border-[#1DB954] transition">
            <h2 className="text-2xl font-semibold mb-3">Post a Job</h2>
            <p className="text-gray-400 mb-6">
              Create a new job listing and link it to a technical coding questions.
            </p>
            <button 
                onClick={() => navigate("/create-job")}
                className="w-full bg-[#1DB954] text-black font-bold py-3 rounded hover:bg-green-400 transition"
            >
              + Create New Listing
            </button>
          </div>

          <div className="bg-gray-900 p-8 rounded-2xl shadow-lg border border-gray-800 hover:border-[#1DB954] transition">
            <h2 className="text-2xl font-semibold mb-3">Review Applicants</h2>
            <p className="text-gray-400 mb-6">
              View incoming applications, CVs, and assessment code results.
            </p>
            <button 
                onClick={() => navigate("/view-applicants")}
                className="w-full bg-gray-700 text-white font-bold py-3 rounded hover:bg-gray-600 transition"
            >
              View Results
            </button>
          </div>

          <div className="bg-gray-900 p-6 rounded-2xl shadow-lg border border-gray-800 hover:border-[#1DB954] transition">
            <h2 className="text-xl font-semibold mb-2">Coding Question Library</h2>
            <p className="text-gray-400 text-sm mb-4">
              Browse and manage coding questions for your assessments.
            </p>
            <button 
                onClick={() => navigate("/coding-library")}
                className="w-full bg-transparent border border-[#1DB954] text-[#1DB954] font-bold py-2 rounded hover:bg-[#1DB954] hover:text-black transition"
            >
              View Library of Questions
            </button>
          </div>

          <div className="bg-gray-900 p-6 rounded-2xl shadow-lg border border-gray-800 hover:border-[#1DB954] transition">
            <h2 className="text-xl font-semibold mb-2">Company Profile</h2>
            <p className="text-gray-400 text-sm mb-4">
              Update company details and logo.
            </p>
            <button 
                onClick={() => navigate("/posterprofile")}
                className="w-full bg-transparent border border-gray-600 text-gray-300 font-bold py-2 rounded hover:bg-gray-700 transition"
            >
              Edit Profile
            </button>
          </div>

          <div>
            <div className="bg-gray-900 p-6 rounded-2xl shadow-lg border border-gray-800 hover:border-[#1DB954] transition">
              <h2 className="text-xl font-semibold mb-2">Manage Listings</h2>
              <p className="text-gray-400 text-sm mb-4">
                Track performance and manage your active roles.
              </p>
              <button 
                  onClick={() => navigate("/manage-jobs")}
                  className="w-full bg-transparent border border-[#1DB954] text-[#1DB954] font-bold py-2 rounded hover:bg-[#1DB954] hover:text-black transition"
              >
                View Listings
              </button>
            </div>
          </div>

        </div>
      </div>
      <Footer />
    </div>
  );
};

export default JobPosterDashboard;