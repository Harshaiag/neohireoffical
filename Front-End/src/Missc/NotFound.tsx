/**
 * NotFound.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the 404 error page layout
 */

import Footer from "../Main/Footer";
import { useEffect } from "react";

const NotFound = () => {

  useEffect(() => {
    document.title = "404 Not Found | NeoHire";
  }, []);

  return (
    <>
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-950">
        <h1 className="text-4xl font-bold mb-4">404</h1>
        <p className="text-lg">Page Not Found</p>
        <a href="/" className="mt-4 text-blue-600 hover:underline">
          Go back home
        </a>
      </div>
      <Footer />
    </>
  );
};

export default NotFound;
