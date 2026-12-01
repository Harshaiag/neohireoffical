/**
 * PosterProfile.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the employer profile editing form
 * - Scaffolding the profile fetch, edit, and save interaction pattern
 */

import { useEffect, useState } from "react";
import PosterNavbar from "./PosterNavbar.tsx";
import Footer from "../Footer.tsx";
import axios from "axios";
import logo from "@/assets/images/logo.png";

interface UserProfile {
  id: number;
  name: string;
  email: string;
  is_verified: boolean;
  user_bio: string | null;
  avatar_url?: string | null;
}

const PosterProfile = () => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [previewAvatar, setPreviewAvatar] = useState<string | null>(null);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [tempBio, setTempBio] = useState<string>("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState<string>("");

  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const idRes = await axios.get(`${apiUrl}/get-userid`, {
          withCredentials: true
        });

        const userId = idRes.data.id;

        if (!userId) {
          throw new Error("No User ID found");
        }

        const profileRes = await axios.get(`${apiUrl}/profile`, {
          params: { id: userId }
        });

        setUser(profileRes.data);
      } catch (err) {
        console.error(err);
        setError("Failed to load profile.");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [apiUrl]);

  useEffect(() => {
    document.title = "Profile | NeoHire";
  }, []);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;

    const file = e.target.files[0];
    const formData = new FormData();
    formData.append("avatar", file);
    formData.append("id", user!.id.toString());

    setPreviewAvatar(URL.createObjectURL(file));
    setUploading(true);

    try {
      const res = await axios.post(`${apiUrl}/upload-avatar`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (user) {
        setUser({
          ...user,
          avatar_url: res.data.avatar_url
        });
        setPreviewAvatar(null);
      }
    } catch {
      setError("Failed to upload avatar.");
      setPreviewAvatar(null);
    } finally {
      setUploading(false);
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      <PosterNavbar />
      <main className="grow flex items-center justify-center px-4 py-10">
        <div className="bg-gray-900 shadow-lg rounded-2xl p-8 w-full max-w-2xl text-center">
          {loading ? (
            <p className="text-white">Loading profile...</p>
          ) : error ? (
            <p className="text-red-600">{error}</p>
          ) : user ? (
            <>
              <div className="flex flex-col items-center gap-3">     
                <img
                  src={previewAvatar || user?.avatar_url || logo}
                  alt="User Avatar"
                  className="h-28 w-28 rounded-full border-4 border-gray-400 object-cover"
                />
                <label className="mt-2 text-sm px-4 py-1 bg-gray-700 text-white rounded cursor-pointer hover:bg-green-600">
                  {uploading ? "Uploading..." : "Change Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageChange}
                  />
                </label>

                {isEditingName ? (
                  <div className="flex flex-col items-center gap-2 mt-2 animate-fade-in">
                    <input
                      type="text"
                      value={tempName}
                      onChange={(e) => setTempName(e.target.value)}
                      className="bg-gray-800 text-white border border-gray-600 rounded px-3 py-1 text-center font-bold text-xl focus:border-green-500 focus:outline-none"
                    />
                    <div className="flex gap-2 text-sm">
                      <button
                        onClick={async () => {
                          try {
                            if (!user) return;
                            await axios.put(`${apiUrl}/update-name`, {
                              id: user.id,
                              name: tempName,
                            });
                            setUser({ ...user, name: tempName });
                            setIsEditingName(false);
                          } catch {
                            setError("Failed to update name.");
                          }
                        }}
                        className="px-3 py-1 bg-green-600 hover:bg-green-500 text-white rounded transition-colors"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setIsEditingName(false)}
                        className="px-3 py-1 bg-gray-700 hover:bg-gray-600 text-white rounded transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 mt-2 group justify-center relative">
                    <h2 className="text-2xl font-bold text-white">{user.name}</h2>
                    <button
                      onClick={() => {
                        setTempName(user.name);
                        setIsEditingName(true);
                      }}
                      className="text-gray-500 hover:text-green-400 transition-colors p-1"
                      title="Rename User"
                    >
                      {/* Pencil Icon */}
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                      </svg>
                    </button>
                  </div>
                )}
                
                <p className="text-gray-400">{user.email}</p>
              </div>
              <div className="mt-6 text-center">
                <h3 className="text-lg font-semibold mb-2 border-b border-gray-700 pb-1 text-white">
                  About Me
                </h3>

                {isEditingBio ? (
                  <div className="flex flex-col gap-2 items-center animate-fade-in">
                    <textarea
                      className="w-full p-2 rounded bg-gray-800 text-white border border-gray-700 focus:border-green-500 focus:outline-none"
                      value={tempBio}
                      onChange={(e) => setTempBio(e.target.value)}
                      rows={4}
                    />
                    <div className="flex gap-2">
                      <button
                        className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-500 transition-colors"
                        onClick={async () => {
                          try {
                            if (!user) return;
                            await axios.put(`${apiUrl}/update-bio`, {
                              email: user.email,
                              bio: tempBio,
                            });
                            setUser({ ...user, user_bio: tempBio });
                            setIsEditingBio(false);
                          } catch {
                            setError("Failed to update bio.");
                          }
                        }}
                      >
                        Save
                      </button>
                      <button
                        className="px-4 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 transition-colors"
                        onClick={() => {
                          setTempBio(user?.user_bio || "");
                          setIsEditingBio(false);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-gray-300 whitespace-pre-wrap">
                    {user.user_bio || "No bio provided."}
                  </p>
                )}
              </div>
              <div className="mt-8 flex justify-center gap-4">
                <button
                  className="px-5 py-2 rounded-lg bg-gray-700 text-white font-semibold hover:bg-green-600 transition-colors"
                  onClick={() => {
                    setTempBio(user?.user_bio || "");
                    setIsEditingBio(true);
                  }}
                >
                  Edit Bio
                </button>
              </div>
            </>
          ) : null}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default PosterProfile;