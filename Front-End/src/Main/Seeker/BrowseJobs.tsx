/**
 * BrowseJobs.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the job listings grid and search/filter bar
 * - Scaffolding the keyword and location filter state and API query pattern
 */

import { useEffect, useState } from "react";
import Navbar from "./Navbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import logo from "@/assets/images/logo.png";

interface Job {
  id: number;
  title: string;
  company_name: string;
  location: string;
  job_type: string;
  salary_range: string;
  description: string;
  created_at: string;
  poster_logo?: string | null;
}

const BrowseJobs = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const apiUrl = import.meta.env.VITE_API_BASE_URL;
  const navigate = useNavigate();

  useEffect(() => {
    const fetchJobs = async () => {
      try {
        const res = await axios.get(`${apiUrl}/jobs`);
        setJobs(res.data);
      } catch (err) {
        console.error(err);
        setError("Failed to load active jobs.");
      } finally {
        setLoading(false);
      }
    };

    fetchJobs();
    document.title = "Browse Jobs | NeoHire";
  }, [apiUrl]);

  const filteredJobs = jobs.filter((job) =>
    job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.company_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col text-white">
      <Navbar />

      <main className="grow px-4 py-10 flex flex-col items-center">
        <div className="w-full max-w-6xl">
          <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-[#1DB954]">Explore Jobs</h1>
              <p className="text-gray-400">Find your next opportunity from top companies.</p>
            </div>
            
            <div className="relative w-full md:w-96">
              <input
                type="text"
                placeholder="Search by title or company..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg py-3 px-4 pl-10 text-white focus:border-[#1DB954] focus:outline-none transition-colors"
              />
              <svg className="w-5 h-5 absolute left-3 top-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-20 text-gray-500">Loading active listings...</div>
          ) : error ? (
            <div className="text-center py-20 text-red-500">{error}</div>
          ) : filteredJobs.length === 0 ? (
            <div className="text-center py-20 bg-gray-900 rounded-xl border border-gray-800">
              <p className="text-gray-400 text-lg">No active jobs found matching your search.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredJobs.map((job) => (
                <div 
                  key={job.id} 
                  className="bg-gray-900 border border-gray-800 rounded-xl p-6 hover:border-[#1DB954] hover:shadow-lg hover:shadow-green-900/20 transition-all duration-300 flex flex-col"
                >
                  <div className="flex gap-4 items-start mb-4">
                    <img 
                      src={job.poster_logo || logo}
                      alt={`${job.company_name} Logo`}
                      className="w-12 h-12 rounded-lg object-cover border border-gray-700 bg-gray-800"
                    />
                    
                    <div className="grow">
                      <div className="flex justify-between items-start">
                        <h3 className="text-xl font-bold text-white leading-tight mb-1">{job.title}</h3>
                        <span className="text-xs bg-gray-800 text-gray-400 px-2 py-1 rounded border border-gray-700 whitespace-nowrap ml-2">
                          {new Date(job.created_at).toLocaleDateString("en-GB", {
                            day: "2-digit", month: "short"
                          })}
                        </span>
                      </div>
                      <p className="text-[#1DB954] font-medium text-sm">{job.company_name}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-4 text-xs text-gray-400">
                    <span className="flex items-center gap-1 bg-gray-800/50 px-2 py-1 rounded">
                       <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                       {job.location}
                    </span>
                    <span className="bg-gray-800/50 px-2 py-1 rounded border border-gray-700/50">
                      {job.job_type}
                    </span>
                    {job.salary_range && (
                      <span className="bg-gray-800/50 px-2 py-1 rounded border border-gray-700/50 text-green-400">
                        {job.salary_range}
                      </span>
                    )}
                  </div>

                  <p className="text-gray-400 text-sm line-clamp-3 mb-6 grow">
                    {job.description}
                  </p>

                  <button 
                    className="w-full bg-white text-black font-bold py-2 rounded-lg hover:bg-gray-200 transition-colors mt-auto" 
                    onClick={() => navigate(`/jobs/${job.id}`)}
                  >
                    View Details & Apply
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

export default BrowseJobs;