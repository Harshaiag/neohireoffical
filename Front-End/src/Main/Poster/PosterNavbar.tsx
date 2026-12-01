/**
 * PosterNavbar.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the employer navigation bar and profile dropdown
 * - Scaffolding the logout flow and active route highlighting
 */

import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import logo from "@/assets/images/logo.png";

const PosterNavbar = () => {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [url, setUrl] = useState<string>("");
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const authRes = await axios.get(`${apiUrl}/authtest`, {
          withCredentials: true,
        });



        if (authRes.data.valid) {
          setIsLoggedIn(true);

        const urlRes = await axios.get(`${apiUrl}/get-avatar-url`, {
          withCredentials: true,
        });

        setUrl(urlRes.data.url || "");

        } else {
          setIsLoggedIn(false);
        }
      } catch (err) {
        console.error("Auth check failed:", err);
        setIsLoggedIn(false);
      }
    };
    checkAuth();
  }, [apiUrl]);

  const handleLogout = async () => {
    try {
      await axios.post(`${apiUrl}/logout`, {}, { withCredentials: true });
      setIsLoggedIn(false);
      navigate("/"); // redirect to login page
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  if (isLoggedIn === null) {
    return (
      <nav className="w-full bg-gray-900 text-white px-6 py-3 flex justify-between items-center shadow-md">
        <span>Loading...</span>
      </nav>
    );
  }

  if (!isLoggedIn) return null;

  return (
    <nav className="w-full bg-gray-900 text-white px-6 py-3 flex justify-between items-center shadow-md">
      {/* Logo */}
      <a href="/posterdashboard">
        <div className="flex items-center gap-2">
          <img
            src={logo}
            alt="NeoHire Logo"
            className="h-10 w-auto object-contain"
          />
          <span className="text-xl font-bold text-green-400">NeoHire</span>
        </div>
      </a>

      {/* Links */}
      <div className="flex items-center gap-6">
        <a href="/posterdashboard" className="hover:text-green-400 transition-colors duration-200">
          Dashboard
        </a>
        <a href="/manage-jobs" className="hover:text-green-400 transition-colors duration-200">
          Manage Jobs
        </a>
        <a href="/posterblogs" className="hover:text-green-400 transition-colors duration-200">
          Blogs
        </a>
      </div>

      {/* Profile + Logout */}
      <div className="flex items-center gap-4">
        <a href="/posterprofile" className="hover:text-green-400 transition-colors duration-200">
         <img src={url || logo} className = "h-10 w-10 object-cover rounded-full border border-gray-600" alt="Profile" />
        </a>
        <button
          onClick={handleLogout}
          className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
        >
          Logout
        </button>
      </div>
    </nav>
  );
};

export default PosterNavbar;
