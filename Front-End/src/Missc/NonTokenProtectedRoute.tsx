/**
 * NonTokenProtectedRoute.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Scaffolding the auth-check redirect pattern that sends authenticated users away from public pages
 */

import { Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import axios from "axios";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const NonTokenProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const [isValid, setIsValid] = useState<boolean | null>(null);
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  useEffect(() => {
    const checkAuthentication = async () => {
      try {
        const res = await axios.get(`${apiUrl}/authtest`, {
          withCredentials: true, // important for sending HTTP-only cookies
        });

        // If backend says user is logged in
        setIsValid(res.data.valid ?? false);
      } catch (err: any) {
        // 401 means not logged in – that’s expected
        if (err.response?.status === 401) {
          setIsValid(false);
        } else {
          console.error("Unexpected authentication check error:", err);
          setIsValid(false);
        }
      }
    };

    checkAuthentication();
  }, []);

  if (isValid === null) {
    return <div className="text-white text-center">Loading...</div>;
  }

  // If user is logged in, redirect away from login/signup
  if (isValid) {
    return <Navigate to="/dashboard" replace />;
  }

  // If user is not logged in, allow access to login/signup
  return <>{children}</>;
};

export default NonTokenProtectedRoute;
