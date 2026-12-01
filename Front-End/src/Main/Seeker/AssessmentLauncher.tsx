/**
 * AssessmentLauncher.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the pre-assessment instructions page
 * - Scaffolding the secure token extraction from URL search params and validation call
 * - Structuring the consent and readiness confirmation step before launching the assessment
 */

import {useSearchParams } from "react-router-dom";
import { useEffect } from "react";

const AssessmentLauncher = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  useEffect(() => {
    document.title = "Assessment Instructions | NeoHire";
  }, []);

  const launchTest = () => {
    const url = `/assessment?token=${token}`;
    const w = window.screen.availWidth;
    const h = window.screen.availHeight;

    window.open(
      url,
      "NeoHireProctoredWindow",
      `width=${w},height=${h},top=0,left=0,menubar=no,toolbar=no,location=no,status=no,resizable=yes`
    );
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center p-6 text-white text-center">
      <div className="max-w-xl bg-gray-900 border border-gray-800 p-10 rounded-2xl shadow-2xl">
        <h1 className="text-3xl font-bold mb-6">Candidate Instructions</h1>
        <ul className="text-left space-y-4 text-gray-300 mb-8">
          <li className="flex gap-3"><span>1.</span> The assessment will open in a new dedicated window.</li>
          <li className="flex gap-3"><span>2.</span> Full-screen mode and webcam access are mandatory.</li>
          <li className="flex gap-3"><span>3.</span> Ensure you are in a quiet, distraction-free environment.</li>
          <li className="flex gap-3"><span>4.</span> You may not open any other applications or tabs during the assessment.</li>
          <li className="flex gap-3 text-yellow-400 font-semibold"><span>5.</span> Your device must have a stable internet connection and a compatible GPU to run the assessment.</li>
          <li className="flex gap-3 text-yellow-400 font-semibold"><span>6.</span> DO NOT CLOSE THE WINDOW OR SWITCH WINDOWS. Closing the window counts as a violation.</li>
          <li className="flex gap-3 text-yellow-400 font-semibold"><span>7.</span> Multiple tab switches, window switches, or closures will result in an immediate and permanent lock.</li>
          <li className="flex gap-3 justify-center italic text-green-500"> WISHING YOU BEST OF LUCK ☘️</li>
        </ul>
        
        <button
          onClick={launchTest}
          className="w-full bg-[#1DB954] hover:bg-green-500 text-black font-extrabold py-4 rounded-full text-lg transition-transform hover:scale-105"
        >
          LAUNCH ASSESSMENT WINDOW
        </button>
      </div>
    </div>
  );
};

export default AssessmentLauncher;