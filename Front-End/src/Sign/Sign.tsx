/**
 * Sign.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the login and registration form layout
 * - Scaffolding the Firebase sign-in flow combined with backend JWT issuance via axios
 * - Structuring the toggle between login and register modes with validation feedback
 * - Suggesting Validator.js for enhanced email validation and error handling in the form
 */

import { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { getAuth, createUserWithEmailAndPassword, sendEmailVerification, signInWithEmailAndPassword } from "firebase/auth";
import app from "../../firebaseConfig"
import isEmail from 'validator/lib/isEmail';

const auth = getAuth(app);
axios.defaults.withCredentials = true; 

function Sign() {
  const [signupEmail, setSignupEmail] = useState("");
  const [signinEmail, setSigninEmail] = useState("");
  const [name, setName] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signinPassword, setSigninPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error" | "">("");
  const [role, setRole] = useState("seeker");

  const [isSigningUp, setIsSigningUp] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'Join | Sign In | NeoHire';
  }, []);

  // ----------------- Signup -----------------
  const signup = async () => {
    // ---------------- Validation ----------------
    if (signupPassword !== confirmPassword) {
      setMessage("Passwords do not match");
      setMessageType("error");
      return;
    }
    if (signupPassword.length < 6) {
      setMessage("Password must be at least 6 characters long");
      setMessageType("error");
      return;
    }

    if (!name.trim() || !signupEmail.trim() || !signupPassword.trim() || !confirmPassword.trim()) {
      setMessage("All fields are required");
      setMessageType("error");
      return;
    }

    if (!isEmail(signupEmail) && signupEmail.trim()) {
      setMessage("Please enter a valid email address");
      setMessageType("error");
      return;
    }

    setIsSigningUp(true);

    let firebaseUser = null;
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, signupEmail, signupPassword);
      firebaseUser = userCredential.user;

      await sendEmailVerification(firebaseUser);

      await axios.post(`${apiUrl}/signup`, {
        name,
        email: signupEmail,
        role: role
      });

      localStorage.setItem("email", signupEmail);
      setMessage("Signup successful! Verification email sent.");
      setMessageType("success");

      navigate("/verifyEmail", { state: { email: signupEmail } });

    } catch (err: any) {

      if (err.code === "auth/email-already-in-use") {
        setMessage("This email is already in use. Please sign in or use a different email.");
        setMessageType("error");
      } else if (err.code === "auth/invalid-email") {
        setMessage("The email address is not valid. Please enter a valid email.");
        setMessageType("error");
      } else {
        // Deleting Firebase user if backend signup fails for any reason other than auth errors
        if (firebaseUser && !err.code?.startsWith("auth/")) {
          await firebaseUser.delete().catch(() => {});
        }
        setMessage(err.response?.data?.detail || err.message || "Signup failed");
        setMessageType("error");
      }
    } finally {
      setIsSigningUp(false);
    }
  };


  // ----------------- Signin -----------------
  const signin = async () => {

    if (!signinPassword.trim()) {
      setMessage("Password is required");
      setMessageType("error");
      return;
    }

    if (!isEmail(signinEmail) && signinEmail.trim()) {
      setMessage("Please enter a valid email address");
      setMessageType("error");
      return;
    }

    setIsSigningIn(true);

    try {
      // ---------------- Firebase Sign-in ----------------
      const userCredential = await signInWithEmailAndPassword(auth, signinEmail, signinPassword);
      const user = userCredential.user;

      // Check if email is verified
      if (!user.emailVerified) {
        setMessage("Please verify your email before signing in.");
        setMessageType("error");
        localStorage.setItem("email", signinEmail);
        navigate("/verifyEmail", { state: { email: signinEmail } });
        return;
      }

      const response = await axios.post(
        `${apiUrl}/signin`,
        { email: signinEmail },
        { withCredentials: true }
      );

      const userRole = response.data.role;

      setMessage("Signin successful!");
      setMessageType("success");
      localStorage.removeItem("email");

      if (userRole === "poster") {
        navigate("/posterdashboard");
      } else {
        navigate("/dashboard");
      }

    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/user-not-found") {
        setMessage("No account found with this email.");
      } else if (err.code === "auth/invalid-credential") {
        setMessage("No account found with this email or the password is incorrect. Please check your details and try again.");
      } else if (err.code === "auth/too-many-requests") {
        setMessage("Too many attempts. Please wait and try again later.");
      } else if (err.response?.data) {
        setMessage(err.response.data.detail || "Signin failed");
      } else {
        const backendDetail =
          err.response?.data?.detail ||
          err.response?.data?.message ||
          err.response?.data?.error ||
          JSON.stringify(err.response.data);

        setMessage(backendDetail);
      }

      setMessageType("error");
    } finally {
      setIsSigningIn(false);
    }
  };


  // ----------------- UI -----------------
  return (
    <div className="h-screen flex flex-col items-center justify-center bg-black">
      <div className="w-full max-w-4xl bg-gray-900 rounded-2xl shadow-lg overflow-hidden">
        {/* Grid: Signup | Signin */}
        <div className="grid grid-cols-1 md:grid-cols-2">
          
          {/* Left Side - Signup */}
          <form className="p-8 flex flex-col justify-center space-y-6 hover:bg-gray-800 transition"
            onSubmit={(e) => {
              e.preventDefault();
              signup();
            }}>
            <h2 className="text-3xl font-bold text-[#1DB954] text-center">
              {role === "poster" ? "Create Employer Account" : "Create Account"}
            </h2>
            <input
              required
              className="w-full px-3 py-2 border border-gray-700 bg-black text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1DB954]"
              placeholder="Name"
              onChange={(e) => setName(e.target.value)}
              disabled={isSigningUp}
            />
            <input
              type="email" required
              className="w-full px-3 py-2 border border-gray-700 bg-black text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1DB954]"
              placeholder="Email"
              onChange={(e) => setSignupEmail(e.target.value)}
              disabled={isSigningUp}

            />
            <input
              type="password" required
              className="w-full px-3 py-2 border border-gray-700 bg-black text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1DB954]"
              placeholder="Password"
              onChange={(e) => setSignupPassword(e.target.value)}
              disabled={isSigningUp}
            />
            <input
              type="password" required
              className="w-full px-3 py-2 border border-gray-700 bg-black text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Confirm Password"
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isSigningUp}
            />
            <button
              type="submit"
              disabled={isSigningUp}
              className={`w-full text-black font-semibold py-2 rounded-lg transition flex justify-center items-center ${
                isSigningUp ? "bg-green-800 cursor-not-allowed opacity-70" : "bg-[#1DB954] hover:bg-green-500 active:bg-green-900"
              }`}
            >
              {isSigningUp ? "Creating Account..." : "Sign Up"}
            </button>
            <p 
              className="text-sm text-gray-400 cursor-pointer hover:text-[#1DB954] transition select-none text-center"
              onClick={() => { if (!isSigningUp) setRole(role === "seeker" ? "poster" : "seeker") }}
            >
                {role === "seeker" ? "Are you an employer?" : "Are you searching for jobs?"}
            </p>
          </form>

          {/* Right Side - Signin */}
          <form className="p-8 flex flex-col justify-center space-y-6 bg-black hover:bg-gray-800 transition"
            onSubmit={(e) => {
              e.preventDefault();
              signin();
            }}>
            <h2 className="text-3xl font-bold text-[#1DB954] text-center">
              Welcome Back
            </h2>
            <input
              type="email" required
              className="w-full px-3 py-2 border border-gray-700 bg-gray-900 text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1DB954]"
              placeholder="Email"
              onChange={(e) => setSigninEmail(e.target.value)}
              disabled={isSigningIn}
            />
            <input
              type="password" required
              className="w-full px-3 py-2 border border-gray-700 bg-gray-900 text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1DB954]"
              placeholder="Password"
              onChange={(e) => setSigninPassword(e.target.value)}
              disabled={isSigningIn}
            />
            <button
              type="submit"
              disabled={isSigningIn}
              className={`w-full text-black font-semibold py-2 rounded-lg transition flex justify-center items-center ${
                isSigningIn ? "bg-green-800 cursor-not-allowed opacity-70" : "bg-[#1DB954] hover:bg-green-500 active:bg-green-900"
              }`}
            >
              {isSigningIn ? "Signing In..." : "Sign In"}
            </button>
            <div className="flex flex-col items-end space-y-2">
                <a href="/forgotpassword" className="text-sm font-bold text-[#1DB954] hover:text-green-400 transition">Forgot Password?</a>
            </div>
          </form>
        </div>
      </div>

      {/* Global Message Box */}
      <div className="absolute top-6 w-full flex justify-center z-50">
        {message && (
          <div
            className={`px-6 py-3 rounded-lg font-bold shadow-xl border ${
              messageType === "success"
              ? "bg-green-900/90 text-green-400 border-green-500"
              : "bg-red-900/90 text-red-400 border-red-500"
            }`}
          >
            {message}
          </div>
        )}
      </div>

      <p className="mt-10 text-center text-2xl md:text-3xl font-orbitron tracking-wide text-green-400 inline-block overflow-hidden whitespace-nowrap border-r-2 border-green-400 animate-typing animate-blink">
        Enter the Future of Hiring...
      </p>
    </div>
  );
}

export default Sign;