/**
 * VerifyEmail.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the email verification prompt page
 * - Scaffolding the resend verification email flow using Firebase sendEmailVerification
 */

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAuth, sendEmailVerification } from "firebase/auth";
import app from "../../firebaseConfig";

export default function VerifyEmail() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const auth = getAuth(app);

  useEffect(() => {
    document.title = "Verify Email | NeoHire";

    // Redirect if user already verified
    if (auth.currentUser?.emailVerified) {
      navigate("/dashboard");
    } else if (!auth.currentUser) {
      // Not logged in, redirect to login
      navigate("/login");
    }
  }, [auth, navigate]);

  const resendEmail = async () => {
    const user = auth.currentUser;

    if (!user) {
      setMessage("You are not logged in. Please login to resend verification email.");
      return;
    }

    try {
      setLoading(true);
      await sendEmailVerification(user);
      setMessage("Verification email sent! Please check your inbox.");
    } catch (error: any) {
      if (error.code === "auth/too-many-requests") {
        setMessage(
          "You have requested verification too many times. Please wait a few minutes before trying again."
        );
      } else {
        setMessage("Error sending email: " + error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen flex flex-col items-center justify-center bg-black text-white">
      <div className="w-full max-w-md bg-gray-900 rounded-2xl shadow-lg p-8 space-y-6 text-center">
        <h2 className="text-3xl font-bold text-[#1DB954]">Verify Your Email</h2>
        <p>
          {auth.currentUser?.email
            ? `A verification link has been sent to ${auth.currentUser.email}. Please check your inbox and click the link to verify your account.`
            : "We could not find your email. Please login again."}
        </p>

        <button
          onClick={resendEmail}
          disabled={loading}
          className="w-full bg-[#1DB954] text-black font-semibold py-2 rounded-lg hover:bg-green-500 transition disabled:opacity-50"
        >
          {loading ? "Sending..." : "Resend Verification Email"}
        </button>

        {message && <p className="mt-4 text-green-400">{message}</p>}

        {/* Back to Homepage button */}
        <button
          onClick={() => navigate("/")}
          className="w-full mt-4 bg-gray-700 text-white font-semibold py-2 rounded-lg hover:bg-gray-600 transition"
        >
          Back to Homepage
        </button>
      </div>
    </div>
  );
}
