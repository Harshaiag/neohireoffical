/**
 * DecisionModal.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the modal overlay and decision form
 * - Scaffolding the accept/reject decision submission with custom message support
 */

import { useState } from "react";
import axios from "axios";

interface DecisionModalProps {
  applicant: {
    application_id: number;
    candidate_name: string;
    candidate_email: string;
  };
  decisionType: "accepted" | "rejected";
  onClose: () => void;
  onSuccess: (applicationId: number, status: string) => void;
  apiUrl: string;
}

const DecisionModal = ({ applicant, decisionType, onClose, onSuccess, apiUrl }: DecisionModalProps) => {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const isAccepted = decisionType === "accepted";
  const isMessageEmpty = message.trim() === "";

  const handleSubmit = async () => {
    if (isMessageEmpty) return;

    setLoading(true);
    try {
      await axios.put(`${apiUrl}/applications/${applicant.application_id}/decision`, {
        status: decisionType,
        custom_message: message
      });
      onSuccess(applicant.application_id, decisionType);
      onClose();
    } catch (err) {
      console.error(err);
      alert("Failed to send decision email.");
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-100 bg-black/80 flex items-center justify-center p-4 animate-fade-in">
       <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 w-full max-w-lg shadow-2xl">
          <h2 className="text-2xl font-bold text-white mb-2">
            {isAccepted ? "Accept" : "Reject"} {applicant.candidate_name}
          </h2>
          <p className="text-gray-400 text-sm mb-6">
            This will automatically send a notification email to <span className="text-gray-300 font-bold">{applicant.candidate_email}</span>.
          </p>

          <div className="mb-4">
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 justify-between">
              <span>Add a Custom Message <span className="text-red-500">*</span></span>
              {isMessageEmpty && <span className="text-red-400 normal-case">Required</span>}
            </label>
            <textarea 
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              placeholder={isAccepted ? "e.g., We loved your clean code! Let's schedule a final chat." : "e.g., Your logic was great, but we needed more React experience."}
              className={`w-full h-32 bg-gray-800 border rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none transition-colors resize-none ${isMessageEmpty ? 'border-red-900/50 focus:border-red-500' : 'border-gray-700 focus:border-[#1DB954]'}`}
            />
          </div>

          <div className="bg-black/30 rounded p-4 mb-6 border border-gray-800/50">
             <h4 className="text-[10px] uppercase font-bold text-gray-500 mb-2">Email Preview</h4>
             <p className="text-xs text-gray-300 line-clamp-3">
               {isAccepted 
                 ? `Congratulations ${applicant.candidate_name}! We are thrilled to let you know that you have successfully passed...` 
                 : `Hi ${applicant.candidate_name}, Thank you for taking the time to complete the coding assessment...`
               }
               {message && <span className="block mt-2 italic text-gray-400 border-l-2 border-gray-600 pl-2">"{message}"</span>}
             </p>
          </div>

          <div className="flex justify-end gap-3">
            <button 
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 bg-gray-800 text-gray-300 rounded hover:bg-gray-700 font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button 
              onClick={handleSubmit}
              disabled={loading || isMessageEmpty}
              className={`px-6 py-2 rounded text-white font-bold transition-colors flex items-center gap-2 ${
                isAccepted ? "bg-green-600 hover:bg-green-500" : "bg-red-700 hover:bg-red-600"
              } disabled:opacity-50 disabled:cursor-not-allowed disabled:grayscale`}
            >
              {loading ? "Sending..." : `Confirm & Send ${isAccepted ? "Offer" : "Rejection"}`}
            </button>
          </div>
       </div>
    </div>
  );
};

export default DecisionModal;