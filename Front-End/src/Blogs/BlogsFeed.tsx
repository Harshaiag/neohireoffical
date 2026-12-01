/**
 * BlogsFeed.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the feed layout and post cards
 * - Scaffolding the infinite scroll pattern using useRef and useCallback
 * - Structuring the like, and comment interaction flows
 */

import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../Main/Seeker/Navbar";
import PosterNavbar from "../Main/Poster/PosterNavbar";
import Footer from "../Main/Footer";
import axios from "axios";
import logo from "@/assets/images/logo.png";


interface Comment {
  id: number;
  content: string;
  author_name: string;
  created_at: string;
  author_avatar?: string;
  vote_count: number;
  user_vote: number;
}

interface AttachedJob {
  id: number;
  title: string;
  location: string;
  salary: string;
}

interface Post {
  id: number;
  content: string;
  created_at: string;
  author_name: string;
  author_role: string;
  author_avatar?: string;
  attached_job?: AttachedJob;
  image_url?: string | null;
  comments: Comment[];
  vote_count: number;
  user_vote: number;
}

interface MyJob {
  id: number;
  title: string;
  location: string;
  salary_range: string;
  is_active: boolean;
}

const BlogsFeed = () => {
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const [user, setUser] = useState<{ id: number; role: string; name: string } | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [myJobs, setMyJobs] = useState<MyJob[]>([]);

  const [newPostContent, setNewPostContent] = useState("");
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [postImage, setPostImage] = useState<File | null>(null);
  const [postImageUrl, setPostImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [userProfileImageUrl, setUserProfileImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [commentInputs, setCommentInputs] = useState<{ [key: number]: string }>({});
  const [expandedPostId, setExpandedPostId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  };

  const fetchFeed = useCallback(async () => {
    try {
      const feedRes = await axios.get(`${apiUrl}/posts`, { withCredentials: true });
      setPosts(feedRes.data);
    } catch (err: unknown) {
      if ((err as any)?.response?.status === 401) {
        navigate("/");
      } else {
        console.error("Failed to load feed", err);
      }
    }
  }, [apiUrl, navigate]);

  useEffect(() => {
    document.title = "Community Feed | NeoHire";
    const initData = async () => {
      setLoading(true);
      try {
        const userRes = await axios.get(`${apiUrl}/get-userid`, { withCredentials: true });
        
        if (userRes.data.id) {
            const profileRes = await axios.get(`${apiUrl}/profile`, { params: { id: userRes.data.id } });
            const userData = profileRes.data;
            const safeRole = userData.role ? userData.role.toLowerCase() : "seeker";
            setUser({ ...userData, role: safeRole });

            try {
                const avaRes = await axios.get(`${apiUrl}/get-avatar-url`, { withCredentials: true });
                if (avaRes.data.url) setUserProfileImageUrl(avaRes.data.url);
            } catch (e) { console.error(e); }

            if (safeRole.includes("poster")) {
                const jobsRes = await axios.get(`${apiUrl}/my-jobs`, { params: { user_id: userRes.data.id } });
                const active = jobsRes.data.filter((j: any) => j.is_active);
                setMyJobs(active);
            }
        }


        await fetchFeed();

      } catch (err: any) {
        if(err.response?.status === 401) navigate("/"); 
      } finally {
        setLoading(false);
      }
    };

    initData();

    const intervalId = setInterval(fetchFeed, 5000);
    return () => clearInterval(intervalId);
  }, [apiUrl, navigate, fetchFeed]);


  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        if (!file.type.startsWith("image/")) {
            alert("Please select an image file.");
            return;
        }

        setPostImage(file);
        setIsUploading(true);
        const formData = new FormData();
        formData.append("file", file);
        
        try {
            const res = await axios.post(`${apiUrl}/upload-post-image`, formData, {
                headers: { "Content-Type": "multipart/form-data" },
                withCredentials: true 
            });
            if (res.data.file_url) setPostImageUrl(res.data.file_url);
        } catch (err) {
            alert("Failed to upload image.");
            setPostImage(null);
        } finally {
            setIsUploading(false);
        }
    }
  };

  const handlePostSubmit = async () => {
    if (!user || (!newPostContent.trim() && !postImageUrl && !selectedJobId)) return;

    try {
      await axios.post(`${apiUrl}/posts`, {
        author_id: user.id,
        content: newPostContent,
        attached_job_id: selectedJobId,
        image_url: postImageUrl 
      }, { withCredentials: true });
      

      setNewPostContent("");
      setSelectedJobId(null);
      setPostImage(null);
      setPostImageUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      fetchFeed();
    } catch (err) {
      alert("Failed to post.");
    }
  };

  const handlePostVote = async (postId: number, direction: 1 | -1) => {
    const oldPosts = [...posts];
    const postIndex = posts.findIndex(p => p.id === postId);
    if(postIndex === -1) return;
    
    const post = posts[postIndex];
    let newVote: 0 | 1 | -1 = direction;
    let newScore = post.vote_count;

    if (post.user_vote === direction) {
        newVote = 0;
        newScore -= direction;
    } else if (post.user_vote === 0) {
        newScore += direction;
    } else {
        newScore += (direction * 2);
    }

    const updatedPosts = [...posts];
    updatedPosts[postIndex] = { ...post, user_vote: newVote, vote_count: newScore };
    setPosts(updatedPosts);

    try {
        await axios.post(`${apiUrl}/posts/${postId}/vote`, { dir: newVote }, { withCredentials: true });
    } catch (err) {
        setPosts(oldPosts);
        console.error("Vote failed");
    }
  };

  const handleCommentVote = async (postId: number, commentId: number, direction: 1 | -1) => {
     const oldPosts = JSON.parse(JSON.stringify(posts)); 
     
     const updatedPosts = [...posts];
     const postIndex = updatedPosts.findIndex(p => p.id === postId);
     if(postIndex === -1) return;

     const commentIndex = updatedPosts[postIndex].comments.findIndex(c => c.id === commentId);
     if(commentIndex === -1) return;

     const comment = updatedPosts[postIndex].comments[commentIndex];
     
     let newVote: 0 | 1 | -1 = direction;
     let newScore = comment.vote_count;

     if(comment.user_vote === direction) {
         newVote = 0;
         newScore -= direction;
     } else if (comment.user_vote === 0) {
         newScore += direction;
     } else {
         newScore += (direction * 2);
     }

     updatedPosts[postIndex].comments[commentIndex] = {
         ...comment,
         user_vote: newVote,
         vote_count: newScore
     };
     setPosts(updatedPosts);

     try {
         await axios.post(`${apiUrl}/comments/${commentId}/vote`, { dir: newVote }, { withCredentials: true });
     } catch (err) {
         setPosts(oldPosts);
         console.error("Comment vote failed");
     }
  };

  const handleCommentSubmit = async (postId: number) => {
    const content = commentInputs[postId];
    if (!user || !content?.trim()) return;

    try {
      await axios.post(`${apiUrl}/comments`, {
        author_id: user.id,
        post_id: postId,
        content: content
      }, { withCredentials: true });

      setCommentInputs({ ...commentInputs, [postId]: "" });
      fetchFeed();
    } catch (err) {
      alert("Failed to comment.");
    }
  };

  const isPoster = user?.role?.toLowerCase().includes("poster");
  const canAttachJob = isPoster || myJobs.length > 0;
  const selectedJobPreview = myJobs.find(j => j.id === selectedJobId);

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col text-white">
      {isPoster ? <PosterNavbar /> : <Navbar />}

      <main className="grow flex justify-center px-4 py-8">
        <div className="w-full max-w-2xl space-y-8">

          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 shadow-xl">
            {user ? (
                <div className="flex gap-4">
                    <div className="w-12 h-12 rounded-full bg-gray-700 flex items-center justify-center font-bold text-xl text-gray-300 shrink-0 uppercase overflow-hidden">
                        <img src={userProfileImageUrl || logo} alt="User" className="w-full h-full object-cover" />
                    </div>
                    
                    <div className="grow">
                        <textarea 
                            className="w-full bg-transparent text-white placeholder-gray-500 focus:outline-none resize-none text-lg"
                            placeholder="What's happening?"
                            rows={2}
                            value={newPostContent}
                            onChange={(e) => setNewPostContent(e.target.value)}
                        />

                        <div className="space-y-3 mt-2">
                            {postImage && (
                                <div className="relative w-fit animate-fade-in">
                                    <img src={URL.createObjectURL(postImage)} alt="Preview" className="h-32 rounded-lg border border-gray-700 object-cover" />
                                    <button 
                                        onClick={() => { setPostImage(null); setPostImageUrl(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                                        className="absolute -top-2 -right-2 bg-gray-800 rounded-full p-1 text-gray-400 hover:text-white border border-gray-600 shadow-md"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                                    </button>
                                </div>
                            )}

                            {selectedJobPreview && (
                                <div className="relative bg-gray-800/50 border border-[#1DB954]/50 rounded-lg p-3 flex justify-between items-center group animate-fade-in">
                                    <div>
                                        <div className="text-[#1DB954] text-[10px] font-bold uppercase tracking-wide">Attached Job</div>
                                        <div className="font-bold text-white text-sm">{selectedJobPreview.title}</div>
                                    </div>
                                    <button onClick={() => setSelectedJobId(null)} className="text-gray-500 hover:text-red-400 p-2">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                                    </button>
                                </div>
                            )}
                        </div>
                        
                        <div className="border-t border-gray-800 mt-4 pt-4 flex justify-between items-center flex-wrap gap-2">
                            <div className="flex items-center gap-4">
                                <label className="cursor-pointer text-[#1DB954] hover:text-green-400 p-2 rounded-full hover:bg-green-900/20 transition-colors" title="Add Image">
                                    <input type="file" className="hidden" accept="image/*" onChange={handleImageSelect} ref={fileInputRef} />
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                </label>

                                {canAttachJob && (
                                    <div className="relative group">
                                        <div className="flex items-center gap-1 text-[#1DB954] cursor-pointer hover:text-green-400 p-2 rounded-full hover:bg-green-900/20 transition-colors">
                                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                            <span className="text-sm font-bold hidden sm:inline">Attach Job</span>
                                        </div>
                                        <select 
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                            value={selectedJobId || ""}
                                            onChange={(e) => setSelectedJobId(Number(e.target.value) || null)}
                                        >
                                            <option value="">Select a job...</option>
                                            {myJobs.map(job => <option key={job.id} value={job.id}>{job.title}</option>)}
                                        </select>
                                    </div>
                                )}
                            </div>

                            <button 
                                onClick={handlePostSubmit}
                                disabled={(!newPostContent.trim() && !postImageUrl && !selectedJobId) || isUploading}
                                className={`px-6 py-2 rounded-full font-bold transition-all ${
                                    (!newPostContent.trim() && !postImageUrl && !selectedJobId) || isUploading
                                    ? "bg-gray-700 text-gray-500 cursor-not-allowed" 
                                    : "bg-[#1DB954] hover:bg-green-400 text-black shadow-lg"
                                }`}
                            >
                                {isUploading ? "Uploading..." : "Post"}
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="text-center py-6">
                   <div className="text-center text-white">Loading...</div>
                </div>
            )}
          </div>

          {loading ? (
             <div className="text-center text-gray-500 py-10 animate-pulse">Loading community feed...</div>
          ) : (
            posts.length === 0 ? (
                <div className="text-center text-gray-500 mt-10 py-10 border border-dashed border-gray-800 rounded-xl">
                    <div className="text-4xl mb-2">📭</div>
                    <p>No posts yet. Be the first to share something!</p>
                </div>
            ) : (
                posts.map((post) => (
                    <div key={post.id} className="bg-gray-900 border border-gray-800 rounded-xl flex overflow-hidden hover:border-gray-700 transition-colors">
                        
                        <div className="w-12 bg-gray-900/50 border-r border-gray-800 flex flex-col items-center py-4 gap-1 shrink-0">
                            <button 
                                onClick={() => handlePostVote(post.id, 1)}
                                className={`p-1 rounded hover:bg-gray-800 transition-colors ${post.user_vote === 1 ? "text-orange-500" : "text-gray-500 hover:text-orange-500"}`}
                            >
                                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M12.781 2.375c-.381-.475-1.181-.475-1.562 0l-8 10A1.001 1.001 0 0 0 4 14h4v7a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-7h4a1.001 1.001 0 0 0 .781-1.625l-8-10zM15 12h-1v8h-4v-8H6.081L12 4.601 17.919 12H15z"/>
                                </svg>
                            </button>
                            <span className={`text-sm font-bold ${
                                post.user_vote === 1 ? "text-orange-500" : 
                                post.user_vote === -1 ? "text-blue-500" : "text-white"
                            }`}>
                                {post.vote_count}
                            </span>
                            <button 
                                onClick={() => handlePostVote(post.id, -1)}
                                className={`p-1 rounded hover:bg-gray-800 transition-colors ${post.user_vote === -1 ? "text-blue-500" : "text-gray-500 hover:text-blue-500"}`}
                            >
                                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M20.906 10.438c.677.639.193 1.562-.688 1.562h-4v7c0 .553-.447 1-1 1h-6c-.553 0-1-.447-1-1v-7H4.219c-.881 0-1.365-.923-.688-1.562l8-7.5c.381-.357.958-.357 1.338 0l8.037 7.5zM10 12v6h4v-6h3.414L12 6.828 6.586 12H10z" transform="rotate(180 12 12)"/>
                                </svg>
                            </button>
                        </div>

                        <div className="p-6 grow">
                            <div className="flex items-start gap-3 mb-4">
                                <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center font-bold text-lg text-gray-300 shrink-0 overflow-hidden uppercase">
                                    <img src={post.author_avatar || logo} alt="avatar" className="w-full h-full object-cover"/>
                                </div>
                                <div>
                                    <div className="font-bold flex items-center gap-2 text-white">
                                        {post.author_name}
                                        {post.author_role.toLowerCase().includes("poster") && (
                                            <span className="bg-blue-500/20 text-blue-400 text-[10px] uppercase px-1.5 py-0.5 rounded border border-blue-500/30 font-bold tracking-wide">Recruiter</span>
                                        )}
                                    </div>
                                    <div className="text-xs text-gray-500">{formatDate(post.created_at)}</div>
                                </div>
                            </div>

                            <p className="text-gray-200 whitespace-pre-wrap mb-4 text-base leading-relaxed">{post.content}</p>

                            {post.image_url && post.image_url !== "null" && (
                                <div className="mb-4 rounded-xl overflow-hidden border border-gray-800">
                                    <img src={post.image_url} alt="Post content" className="w-full max-h-125 object-cover bg-gray-950" />
                                </div>
                            )}

                            {post.attached_job && (
                                <div className="mb-6 bg-gray-950 border border-gray-800 rounded-lg p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center hover:border-[#1DB954] transition-colors gap-4">
                                    <div>
                                        <div className="text-[#1DB954] text-xs font-bold uppercase tracking-wider mb-1 flex items-center gap-1">
                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                            Hiring Alert
                                        </div>
                                        <h4 className="font-bold text-lg text-white">{post.attached_job.title}</h4>
                                        <div className="text-gray-400 text-sm mt-1">{post.attached_job.location} • {post.attached_job.salary}</div>
                                    </div>
                                    <button onClick={() => navigate(`/jobs/${post.attached_job?.id}`)} className="px-5 py-2 bg-white hover:bg-gray-200 text-black font-bold rounded-full text-sm transition-colors whitespace-nowrap">
                                        View Job
                                    </button>
                                </div>
                            )}

                            <div className="flex items-center gap-6 text-gray-400 text-sm border-t border-gray-800 pt-3">
                                <button className="flex items-center gap-2 hover:text-[#1DB954] transition-colors" onClick={() => setExpandedPostId(expandedPostId === post.id ? null : post.id)}>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                                    {post.comments.length} Comments
                                </button>
                            </div>

                            {expandedPostId === post.id && (
                                <div className="mt-4 pt-4 border-t border-gray-800 space-y-4 animate-fade-in">
                                    {post.comments.map(comment => (
                                        <div key={comment.id} className="flex gap-2">
                                            <div className="flex flex-col items-center gap-0.5 pt-1">
                                                <button onClick={() => handleCommentVote(post.id, comment.id, 1)} className={`hover:bg-gray-800 rounded p-0.5 ${comment.user_vote === 1 ? "text-orange-500" : "text-gray-500 hover:text-orange-500"}`}>
                                                     <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12.781 2.375c-.381-.475-1.181-.475-1.562 0l-8 10A1.001 1.001 0 0 0 4 14h4v7a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-7h4a1.001 1.001 0 0 0 .781-1.625l-8-10zM15 12h-1v8h-4v-8H6.081L12 4.601 17.919 12H15z"/></svg>
                                                </button>
                                                <span className={`text-[10px] font-bold ${comment.user_vote !== 0 ? (comment.user_vote === 1 ? "text-orange-500" : "text-blue-500") : "text-gray-600"}`}>
                                                    {comment.vote_count}
                                                </span>
                                                <button onClick={() => handleCommentVote(post.id, comment.id, -1)} className={`hover:bg-gray-800 rounded p-0.5 ${comment.user_vote === -1 ? "text-blue-500" : "text-gray-500 hover:text-blue-500"}`}>
                                                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M20.906 10.438c.677.639.193 1.562-.688 1.562h-4v7c0 .553-.447 1-1 1h-6c-.553 0-1-.447-1-1v-7H4.219c-.881 0-1.365-.923-.688-1.562l8-7.5c.381-.357.958-.357 1.338 0l8.037 7.5zM10 12v6h4v-6h3.414L12 6.828 6.586 12H10z" transform="rotate(180 12 12)"/></svg>
                                                </button>
                                            </div>

                                            <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center text-xs font-bold text-gray-400 shrink-0 uppercase overflow-hidden">
                                                <img src={comment.author_avatar || logo} alt="avatar" className="w-full h-full object-cover"/>
                                            </div>
                                            <div className="bg-gray-800/50 rounded-lg p-3 grow">
                                                <div className="flex justify-between items-baseline mb-1">
                                                    <span className="font-bold text-sm text-gray-300">{comment.author_name}</span>
                                                    <span className="text-[10px] text-gray-500">{formatDate(comment.created_at)}</span>
                                                </div>
                                                <p className="text-sm text-gray-400">{comment.content}</p>
                                            </div>
                                        </div>
                                    ))}
                                    
                                    <div className="flex gap-3 mt-4 pl-10">
                                        {user && (
                                            <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center text-xs font-bold text-gray-400 shrink-0 uppercase overflow-hidden">
                                                <img src={userProfileImageUrl || logo} alt="User" className="w-full h-full object-cover" />
                                            </div>
                                        )}
                                        <input 
                                            type="text" 
                                            placeholder="Write a reply..."
                                            className="grow bg-gray-950 border border-gray-700 rounded-full px-4 py-2 text-sm focus:border-[#1DB954] outline-none transition-colors text-white"
                                            value={commentInputs[post.id] || ""}
                                            onChange={(e) => setCommentInputs({...commentInputs, [post.id]: e.target.value})}
                                            onKeyDown={(e) => e.key === 'Enter' && handleCommentSubmit(post.id)}
                                        />
                                        <button onClick={() => handleCommentSubmit(post.id)} className="p-2 text-[#1DB954] hover:text-green-400">
                                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ))
            )
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default BlogsFeed;