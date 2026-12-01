/**
 * JobDetails.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the job detail view and required skills tags
 * - Scaffolding the job fetch by ID and apply button navigation pattern
 */

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Navbar from "./Navbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";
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
  is_active: boolean;
  poster_logo?: string | null;
}

const JobDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchJob = async () => {
      try {
        const res = await axios.get(`${apiUrl}/jobs/${id}`);
        setJob(res.data);
      } catch (err) {
        console.error(err);
        setError("Job not found or has been removed.");
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchJob();
  }, [id, apiUrl]);

  useEffect(() => {
    document.title = `${job?.title || "Job Details"} | NeoHire`;
  }, [job?.title]);

  if (loading) return <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">Loading...</div>;
  if (error || !job) return <div className="min-h-screen bg-gray-950 flex items-center justify-center text-red-500">{error} <button onClick={() => navigate("/jobs")} className="ml-2 text-white underline">Go back to Browse Jobs</button>
  </div>;

 return (
    <div className="min-h-screen bg-gray-950 flex flex-col text-white">
      <Navbar />
      
      <main className="grow flex justify-center px-4 py-12">
        <div className="w-full max-w-4xl">
          
          <button 
            onClick={() => navigate(-1)} 
            className="text-gray-400 hover:text-white mb-6 flex items-center gap-2 transition-colors"
          >
            ← Back to Jobs
          </button>

          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-xl">

            <div className="flex flex-col md:flex-row justify-between items-start border-b border-gray-800 pb-6 mb-6">
              <div className="flex gap-5">
                <img 
                  src={job.poster_logo || logo} 
                  alt={`${job.company_name} Logo`}
                  className="w-20 h-20 rounded-xl object-cover border border-gray-700 bg-gray-800 shrink-0 hidden sm:block" 
                />

                <div>
                  <h1 className="text-3xl md:text-4xl font-bold text-white mb-2 leading-tight">{job.title}</h1>
                  <div className="text-xl text-[#1DB954] font-semibold mb-4 flex items-center gap-2">
                    <img 
                      src={job.poster_logo || logo} 
                      className="w-8 h-8 rounded object-cover sm:hidden" 
                    />
                    {job.company_name}
                  </div>
                  
                  <div className="flex flex-wrap gap-4 text-gray-400 text-sm">
                    <span className="flex items-center gap-1 bg-gray-800/50 px-2 py-1 rounded">
                      📍 {job.location}
                    </span>
                    <span className="flex items-center gap-1 bg-gray-800/50 px-2 py-1 rounded">
                      💼 {job.job_type}
                    </span>
                    <span className="flex items-center gap-1 bg-gray-800/50 px-2 py-1 rounded">
                      📅 Posted {new Date(job.created_at).toLocaleDateString("en-GB", {
                          day: "2-digit", month: "long", year: "numeric"
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 md:mt-0 md:ml-4 self-start">
                 {job.is_active ? (
                    <button 
                        onClick={() => navigate(`/apply/${job.id}`)}
                        className="whitespace-nowrap px-8 py-3 bg-[#1DB954] hover:bg-green-400 text-black font-bold rounded-full shadow-lg hover:shadow-green-900/40 transition-all transform hover:scale-105"
                    >
                        Apply Now
                    </button>
                 ) : (
                    <span className="px-6 py-2 bg-gray-700 text-gray-400 rounded-full font-bold cursor-not-allowed whitespace-nowrap">
                        Closed
                    </span>
                 )}
              </div>
            </div>
            {job.salary_range && (
                <div className="mb-8">
                    <span className="bg-gray-800 text-green-400 px-4 py-2 rounded-lg border border-gray-700 font-mono text-lg">
                        💰 {job.salary_range}
                    </span>
                </div>
            )}

            <div className="prose prose-invert max-w-none text-gray-300">
              <h3 className="text-xl font-bold text-white mb-4">Job Description</h3>
              <p className="whitespace-pre-wrap leading-relaxed">
                {job.description}
              </p>
            </div>

          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default JobDetails;