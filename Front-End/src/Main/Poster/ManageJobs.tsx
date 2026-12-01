/**
 * ManageJobs.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the job listings management table
 * - Scaffolding the job activate/deactivate and delete interaction patterns
 * - Structuring the useCallback-optimised fetch and refresh logic
 */

import { useCallback, useEffect, useState } from "react";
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

const ManageJobs = () => {
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const [jobs, setJobs] = useState<MyJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMyJobs = useCallback(async () => {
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
  }, [apiUrl]);

  useEffect(() => {
    fetchMyJobs();
    document.title = "Manage Jobs | NeoHire";
  }, [fetchMyJobs]);

  const handleToggleStatus = async (jobId: number) => {
    try {
      await axios.put(`${apiUrl}/jobs/${jobId}/toggle-status`);

      setJobs((prev) => 
        prev.map((job) => 
          job.id === jobId ? { ...job, is_active: !job.is_active } : job
        )
      );
    } catch (err) {
      alert("Failed to update status");
    }
  };

  const handleDelete = async (jobId: number) => {
    if (!confirm("Are you sure? This will delete the job and close it to new applicants.")) return;

    try {
      await axios.delete(`${apiUrl}/jobs/${jobId}`);
      await fetchMyJobs();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to delete job.");
    }
  };

  const activeJobs = jobs.filter(j => !j.is_deleted);
  const archivedJobs = jobs.filter(j => j.is_deleted);

  const JobTableRow = ({ job, isArchived = false }: { job: MyJob, isArchived?: boolean }) => (
    <tr className={`border-b border-gray-800 transition-colors ${isArchived ? "bg-gray-900/50 opacity-75 grayscale" : "hover:bg-gray-800/50"}`}>
      <td className="p-4">
        <div className="flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full ${isArchived ? 'bg-gray-600' : job.is_active ? 'bg-green-500' : 'bg-yellow-500'}`} title={isArchived ? 'Deleted' : job.is_active ? 'Active' : 'Closed'}></div>
          <div>
              <div className="font-bold text-white text-lg">{job.title} {isArchived && <span className="text-xs ml-2 bg-gray-800 text-gray-400 px-2 py-0.5 rounded">DELETED</span>}</div>
              <div className="text-sm text-gray-500">{job.company_name} • {job.location}</div>
          </div>
        </div>
      </td>
      <td className="p-4 text-gray-400">
        {new Date(job.created_at).toLocaleDateString("en-GB", {
            day: "2-digit", month: "short", year: "numeric"
        })}
      </td>
      <td className="p-4 text-center">
        <span className={`inline-block px-3 py-1 rounded-full text-sm font-bold ${job.application_count > 0 ? (isArchived ? "bg-gray-800 text-gray-400" : "bg-blue-900/30 text-blue-400") : "bg-gray-800 text-gray-500"}`}>
          {job.application_count}
        </span>
      </td>
      <td className="p-4 text-center">
        {isArchived ? (
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border border-gray-600 bg-gray-800 text-gray-400">
            Archived
          </span>
        ) : (
          <button 
            onClick={() => handleToggleStatus(job.id)}
            className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border transition-all ${
                job.is_active 
                  ? "border-green-800 bg-green-900/20 text-green-400 hover:bg-red-900/20 hover:text-red-400 hover:border-red-800 group"
                  : "border-gray-600 bg-gray-800 text-gray-400 hover:bg-green-900/20 hover:text-green-400 hover:border-green-800"
            }`}
            title="Click to toggle visibility"
          >
            {job.is_active ? "Active" : "Paused"}
          </button>
        )}
      </td>
      <td className="p-4 text-right">
        {!isArchived && (
          <div className="flex justify-end items-center gap-4">
            <button 
              className="text-red-500 hover:text-red-400 text-sm font-medium transition-colors"
              onClick={() => handleDelete(job.id)}
            >
              Delete
            </button>
          </div>
        )}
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
              <h1 className="text-3xl font-bold text-white">Manage Listings</h1>
              <p className="text-gray-400">Track performance and manage your active roles.</p>
            </div>
            <button 
              onClick={() => navigate("/create-job")}
              className="bg-[#1DB954] hover:bg-green-400 text-black font-bold py-2 px-6 rounded-lg transition-transform transform hover:scale-105 shadow-lg shadow-green-900/20"
            >
              + Post New Job
            </button>
          </div>

          {loading ? (
            <div className="text-center py-20 text-gray-500">Loading your listings...</div>
          ) : error ? (
            <div className="text-center py-20 text-red-500">{error}</div>
          ) : jobs.length === 0 ? (
             <div className="bg-gray-900 rounded-xl p-10 text-center border border-gray-800">
                <p className="text-gray-400 text-lg mb-4">You haven't posted any jobs yet.</p>
                <button onClick={() => navigate("/create-job")} className="text-[#1DB954] hover:underline">Create your first listing</button>
             </div>
          ) : (
            <div className="flex flex-col gap-8">
              
              {/* ACTIVE LISTINGS */}
              {activeJobs.length > 0 && (
                <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden shadow-xl">
                  <div className="bg-gray-800 px-6 py-4 border-b border-gray-700">
                    <h2 className="text-lg font-bold text-white">Active & Paused Listings</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-800/50 text-gray-400 text-sm uppercase">
                          <th className="p-4 border-b border-gray-700">Job Title</th>
                          <th className="p-4 border-b border-gray-700">Posted Date</th>
                          <th className="p-4 border-b border-gray-700 text-center">Applicants</th>
                          <th className="p-4 border-b border-gray-700 text-center">Status</th>
                          <th className="p-4 border-b border-gray-700 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeJobs.map((job) => <JobTableRow key={job.id} job={job} />)}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ARCHIVED LISTINGS */}
              {archivedJobs.length > 0 && (
                <div className="bg-gray-900/50 rounded-xl border border-gray-800/50 overflow-hidden mt-4">
                  <div className="bg-gray-800/30 px-6 py-4 border-b border-gray-800 flex justify-between items-center">
                    <h2 className="text-lg font-bold text-gray-400">Archived Listings</h2>
                    <span className="text-xs bg-gray-800 text-gray-500 px-2 py-1 rounded">Read Only</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <tbody>
                        {archivedJobs.map((job) => <JobTableRow key={job.id} job={job} isArchived={true} />)}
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

export default ManageJobs;