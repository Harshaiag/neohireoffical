/**
 * Dashboard.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the candidate home page and application status cards
 * - Scaffolding the recent applications fetch and status badge display pattern
 */

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "./Navbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";

const Dashboard = () => {
  const [user, setUser] = useState<string | null>(null);
  const [,setEmail] = useState<string | null>(null);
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

        setUser(usernameResponse.data.name || "Job Seeker");
        setEmail(emailResponse.data.email || "No Email");
      } catch (error) {
        console.error("Failed to fetch user data:", error);
        setUser("User");
      }
    };

    fetchUserData();
  }, [apiUrl]);

  useEffect(() => {
    document.title = "Seeker Dashboard | NeoHire";
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <Navbar />

      <div className="flex flex-col items-center mt-10 px-4">

        <div className="w-full max-w-4xl mb-8">
          <h1 className="text-3xl font-bold text-[#1DB954]">
            Hello, {user}
          </h1>
          <p className="text-gray-400">Ready to find your next opportunity?</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full max-w-4xl">
          
          <div className="bg-gray-900 p-6 rounded-2xl shadow-lg border border-gray-800 hover:border-[#1DB954] transition">
            <h2 className="text-xl font-semibold mb-2">Browse Jobs</h2>
            <p className="text-gray-400 text-sm mb-4">
              Search active listings and take real-time assessments.
            </p>
            <button 
                onClick={() => navigate("/jobs")}
                className="w-full bg-[#1DB954] text-black font-bold py-2 rounded hover:bg-green-400 transition"
            >
              Search Now
            </button>
          </div>

          <div className="bg-gray-900 p-6 rounded-2xl shadow-lg border border-gray-800 hover:border-[#1DB954] transition">
            <h2 className="text-xl font-semibold mb-2">My Profile</h2>
            <p className="text-gray-400 text-sm mb-4">
              Update your skills and upload your CV (PDF).
            </p>
            <button 
                onClick={() => navigate("/profile")}
                className="w-full bg-gray-700 text-white font-bold py-2 rounded hover:bg-gray-600 transition"
            >
              Edit Profile
            </button>
          </div>

           <div className="bg-gray-900 p-6 rounded-2xl shadow-lg border border-gray-800 hover:border-[#1DB954] transition">
            <h2 className="text-xl font-semibold mb-2">Community</h2>
            <p className="text-gray-400 text-sm mb-4">
              Read blogs and share advice with other graduates.
            </p>
            <button 
                onClick={() => navigate("/blogs")}
                className="w-full bg-gray-700 text-white font-bold py-2 rounded hover:bg-gray-600 transition"
            >
              View Blogs
            </button>
          </div>

                     <div className="bg-gray-900 p-6 rounded-2xl shadow-lg border border-gray-800 hover:border-[#1DB954] transition">
            <h2 className="text-xl font-semibold mb-2">Manage CVs</h2>
            <p className="text-gray-400 text-sm mb-4">
              View, manage and compare your uploaded CV history.
            </p>
            <button 
                onClick={() => navigate("/cv-manage")}
                className="w-full bg-gray-700 text-white font-bold py-2 rounded hover:bg-gray-600 transition"
            >
              Manage CVs
            </button>
          </div>
          
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Dashboard;