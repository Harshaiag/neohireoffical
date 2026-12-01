/**
 * ViewApplicants.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the applicant overview and job selection list
 * - Scaffolding the job-to-stage navigation pattern linking to Stage 1 and Stage 2
 */

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PosterNavbar from "./PosterNavbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";

interface MyJob {
  id: number;
  title: string;
  company_name: string;
  location: string;
  created_at: string;
  is_active: boolean;
  is_deleted: boolean;
  application_count: number;
}

const ViewApplicants = () => {
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const [jobs, setJobs] = useState<MyJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchMyJobs = async () => {
      try {
        const idRes = await axios.get(`${apiUrl}/get-userid`, { withCredentials: true });
        if (!idRes.data.id) throw new Error("Not authenticated");

        const jobRes = await axios.get(`${apiUrl}/my-jobs`, {
          params: { user_id: idRes.data.id }
        });
        setJobs(jobRes.data);
      } catch (err) {
        console.error(err);
        setError("Failed to load your jobs.");
      } finally {
        setLoading(false);
      }
    };

    fetchMyJobs();
    document.title = "Applicant Pipeline | NeoHire";
  }, [apiUrl]);

  const activePipelines = jobs.filter(j => !j.is_deleted);
  const archivedPipelines = jobs.filter(j => j.is_deleted);

  const JobTableRow = ({ job, isArchived = false }: { job: MyJob, isArchived?: boolean }) => (
    <tr className={`border-b border-gray-800 transition-colors ${isArchived ? "bg-gray-900/50 opacity-75 grayscale" : "hover:bg-gray-800/50"}`}>
      <td className="p-4">
        <div className="flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full ${isArchived ? 'bg-gray-600' : job.is_active ? 'bg-green-500' : 'bg-yellow-500'}`} title={isArchived ? 'Deleted' : job.is_active ? 'Active' : 'Closed'}></div>
          <div>
              <div className="font-bold text-white text-lg">{job.title} {isArchived && <span className="text-xs ml-2 bg-gray-800 text-gray-400 px-2 py-0.5 rounded">DELETED</span>}</div>
              <div className="text-sm text-gray-500">{job.location}</div>
          </div>
        </div>
      </td>
      <td className="p-4 text-center">
        <span className={`inline-block px-4 py-1.5 rounded-full text-sm font-bold ${job.application_count > 0 ? (isArchived ? "bg-gray-800 text-gray-400" : "bg-blue-900/30 text-blue-400 border border-blue-800/50") : "bg-gray-800 text-gray-500 border border-gray-700"}`}>
          {job.application_count} Candidates
        </span>
      </td>
      <td className="p-4">
        <div className="flex justify-center items-center gap-3">
          <button 
            onClick={() => navigate(`/jobs/${job.id}/stage-1`)}
            disabled={job.application_count === 0}
            className={`px-4 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-600 rounded-lg text-sm font-bold text-white transition-colors flex items-center gap-2`}
          >
            <span className={isArchived ? "text-gray-500" : "text-[#1DB954]"}>●</span> Stage I (CVs)
          </button>
          
          <button 
            onClick={() => navigate(`/jobs/${job.id}/stage-2`)}
            disabled={job.application_count === 0}
            className={`px-4 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-600 rounded-lg text-sm font-bold text-white transition-colors flex items-center gap-2`}
          >
            <span className={isArchived ? "text-gray-500" : "text-blue-500"}>●</span> Stage II (Code)
          </button>
        </div>
      </td>
    </tr>
  );

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col text-white">
      <PosterNavbar />
      
      <main className="grow px-4 py-10 flex justify-center">
        <div className="w-full max-w-6xl">
          
          <div className="flex justify-between items-center mb-8">
            <div>
              <h1 className="text-3xl font-bold text-white">Applicant Pipeline Hub</h1>
              <p className="text-gray-400">Select a job below to review candidates in Stage I or Stage II.</p>
            </div>
            <button 
              onClick={() => navigate("/manage-jobs")}
              className="bg-gray-800 hover:bg-gray-700 text-white font-bold py-2 px-6 rounded-lg transition-colors border border-gray-700"
            >
              Manage Job
            </button>
          </div>

          {loading ? (
            <div className="text-center py-20 text-gray-500">Loading your active pipelines...</div>
          ) : error ? (
            <div className="text-center py-20 text-red-500">{error}</div>
          ) : jobs.length === 0 ? (
             <div className="bg-gray-900 rounded-xl p-10 text-center border border-gray-800">
                <p className="text-gray-400 text-lg mb-4">You haven't posted any jobs yet.</p>
                <button onClick={() => navigate("/create-job")} className="text-[#1DB954] hover:underline">Create your first listing</button>
             </div>
          ) : (
            <div className="flex flex-col gap-8">
              {activePipelines.length > 0 && (
                <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden shadow-xl">
                  <div className="bg-gray-800 px-6 py-4 border-b border-gray-700">
                    <h2 className="text-lg font-bold text-white">Active & Paused Pipelines</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-800/50 text-gray-400 text-sm uppercase">
                          <th className="p-4 border-b border-gray-700">Role</th>
                          <th className="p-4 border-b border-gray-700 text-center">Total Applicants</th>
                          <th className="p-4 border-b border-gray-700 text-center">Pipeline Navigation</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activePipelines.map((job) => <JobTableRow key={job.id} job={job} />)}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {archivedPipelines.length > 0 && (
                <div className="bg-gray-900/50 rounded-xl border border-gray-800/50 overflow-hidden mt-4">
                  <div className="bg-gray-800/30 px-6 py-4 border-b border-gray-800 flex justify-between items-center">
                    <h2 className="text-lg font-bold text-gray-400">Historical / Deleted Pipelines</h2>
                    <span className="text-xs bg-gray-800 text-gray-500 px-2 py-1 rounded">Read Only</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <tbody>
                        {archivedPipelines.map((job) => <JobTableRow key={job.id} job={job} isArchived={true} />)}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ViewApplicants;