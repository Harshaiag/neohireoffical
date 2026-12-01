/**
 * Footer.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the footer layout and branding section
 */

// The NeoHire logo was generated using Leonardo.ai, an AI image generation platform which provides a royalty-free license for commercial use.
import logo from "@/assets/images/logo.png";

const Footer = () => {


  return (
    <footer className="fixed bottom-0 left-0 w-full bg-gray-900 text-gray-300 px-6 py-4 shadow-inner">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center">
        <div className="flex items-center gap-2 mb-2 md:mb-0">
          <img
            src={logo}
            alt="NeoHire Logo"
            className="h-6 w-auto object-contain"
          />
          <span className="text-sm font-semibold text-green-400">NeoHire</span>
        </div>
        <p className="text-xs text-gray-500">
          © {new Date().getFullYear()} NeoHire. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;

