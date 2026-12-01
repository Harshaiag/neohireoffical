/**
 * ForgotPassword.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the password reset request form
 * - Scaffolding the Firebase sendPasswordResetEmail flow with success/error feedback
 * - Suggesting Validator.js for enhanced email validation and error handling in the form
 */

import { useState, useEffect } from "react";
import { getAuth, sendPasswordResetEmail } from "firebase/auth";
import app from "../../firebaseConfig";
import isEmail from 'validator/lib/isEmail';

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Forgot Password | NeoHire";
  }, []);

  const handleForgotPassword = async () => {
    if (!email) {
      setMessage("Please enter your email.");
      setMessageType("error");
      return;
    }

    if (!isEmail(email) && email.trim()) {
      setMessage("Please enter a valid email address.");
      setMessageType("error");
      return;
    }

    try {
      setLoading(true);
      const auth = getAuth(app);
      await sendPasswordResetEmail(auth, email);
      setMessage("Password reset email sent! Please check your inbox if an account exists with this email.");
      setMessageType("success");
    } catch (error: any) {
      if (error.code === "auth/user-not-found") {
        setMessage("No account found with this email.");
      } else {
        setMessage("Error: " + error.message);
      }
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen flex flex-col items-center justify-center bg-black text-white">
      <div className="w-full max-w-md bg-gray-900 rounded-2xl shadow-lg p-8 space-y-6">
        <h2 className="text-3xl font-bold text-[#1DB954] text-center">
          Forgot Password
        </h2>

        <p className="text-gray-400 text-center">Enter your email to reset your password</p>

        <input
          type="email" required
          className="w-full px-3 py-2 border border-gray-700 bg-black text-white rounded-lg 
                     focus:outline-none focus:ring-2 focus:ring-[#1DB954] text-center text-lg"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <button
          onClick={handleForgotPassword}
          disabled={loading}
          className="w-full bg-[#1DB954] text-black font-semibold py-2 rounded-lg hover:bg-green-500 transition disabled:opacity-50"
        >
          {loading ? "Sending..." : "Send Password Reset Link"}
        </button>

        {message && (
          <>
            <div
              className={`mt-4 text-center font-medium ${
                messageType === "success"
                  ? "text-green-400"
                  : "text-red-400"
              }`}
            >
              {message}
            </div>
            <div className="mt-4 text-center">
              <a
                href="/"  
                className="text-[#1DB954] hover:underline"
              >
                Back to Sign In
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
