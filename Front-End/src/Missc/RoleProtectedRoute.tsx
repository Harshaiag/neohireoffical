/**
 * RoleProtectedRoute.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the loading state
 * - Scaffolding the JWT role validation pattern using an /authtest endpoint
 * - Handling the wrong_role redirect logic to route seekers and posters to their respective dashboards
 */

import { Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import axios from "axios";

interface RoleProtectedProps {
  children: React.ReactNode;
  allowedRole: "seeker" | "poster";
}

const RoleProtectedRoute = ({ children, allowedRole }: RoleProtectedProps) => {
  const [status, setStatus] = useState<"loading" | "authorised" | "unauthorised" | "wrong_role">("loading");
  const [userRole, setUserRole] = useState<string>("");
    const apiUrl = import.meta.env.VITE_API_BASE_URL;

  useEffect(() => {
    const verifyTokenAndRole = async () => {
      try {
        const res = await axios.get(`${apiUrl}/authtest`, {
          withCredentials: true,
        });

        if (!res.data.valid) {
          setStatus("unauthorised");
          return;
        }
        const currentRole = res.data.user_role;

        setUserRole(currentRole);

        if (currentRole === allowedRole) {
          setStatus("authorised");
        } else {
          setStatus("wrong_role");
        }

      } catch (error) {
        console.error("Role validation failed:", error);
        setStatus("unauthorised");
      }
    };

    verifyTokenAndRole();
  }, [allowedRole, apiUrl]);

  if (status === "loading") {
    return <div className="text-center text-white">Loading...</div>;
  }

  if (status === "unauthorised") {
    return <Navigate to="/" replace />;
  }

if (status === "wrong_role") {
    if (userRole === "seeker") {
      return <Navigate to="/dashboard" replace />;
    } else {
      return <Navigate to="/posterdashboard" replace />;
    }
  }

  return <>{children}</>;
};

export default RoleProtectedRoute;
