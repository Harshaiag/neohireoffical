/**
 * Assessment.tsx
 * 
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Resolving a timer reset vulnerability on page refresh
 * - Generating Tailwind CSS styles for a polished UI
 * - Fixing stale closure issues in the face detection interval using React refs
 * - Adding tab_warning audit logging and lockReason tracking
 * - Sourcing EAR landmark indices from tfjs-models/face-landmarks-detection/src/constants.ts
 * 
 * References:
 * - MediaPipe FaceMesh: Kartynnik et al., arXiv:1907.06724 (2019)
 * - Eye Aspect Ratio: Soukupova & Cech, CVWW (2016)
 * - EAR Indices: https://github.com/tensorflow/tfjs-models/blob/master/face-landmarks-detection/src/constants.ts
 */

import { useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import Editor from "@monaco-editor/react";
import * as tf from "@tensorflow/tfjs";
import "@tensorflow/tfjs-backend-webgl";
import * as faceLandmarksDetection from "@tensorflow-models/face-landmarks-detection";

import judge0Stubs from "../../assets/judge0_starter_code.json";

interface QuestionData {
  id: number;
  title: string;
  example: string;
  description: string;
  difficulty: string;
  starter_codes: { language_name: string; code: string }[];
}

interface SavedQuestionData extends QuestionData {
  saved_code?: string;
  saved_language?: string;
}

interface AssessmentResponse {
  valid: boolean;
  assessment_id: number;
  job_title: string;
  candidate_id: number;
  duration_seconds: number;
  questions: QuestionData[];
}

interface PersistedState {
  timeLeft: number;
  codeMap: Record<number, Record<string, string>>;
  activeQIndex: number;
  languageMap: Record<number, string>;
  isTestStarted: boolean;
  tabWarnings: number;
}

// ----------------- Constants & Helpers -----------------
const MAX_WARNINGS = 3;
const AUTOSAVE_INTERVAL_MS = 60_000;
const SESSION_KEY = (token: string) => `neohire_assessment_${token}`;
const BLINK_THRESHOLD = 0.25;
const LIVENESS_TIMEOUT_MS = 15000;

const loadSession = (token: string): Partial<PersistedState> => {
  try {
    const raw = localStorage.getItem(SESSION_KEY(token));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveSession = (token: string, state: PersistedState) => {
  try {
    localStorage.setItem(SESSION_KEY(token), JSON.stringify(state));
  } catch (error) {
    console.error("Failed to save assessment session:", error);
  }
};

const euclideanDistance = (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
};

const calculateEAR = (eye: { x: number; y: number }[]) => {
  const v1 = euclideanDistance(eye[1], eye[5]);
  const v2 = euclideanDistance(eye[2], eye[4]);
  const h = euclideanDistance(eye[0], eye[3]);
  return (v1 + v2) / (2.0 * h);
};

const formatOutput = (raw: string): { lines: { type: "pass" | "fail" | "warn" | "info" | "summary"; text: string }[] } => {
  const lines = raw.split("\n").map((line) => {
    const trimmed = line.trim();
    if (trimmed.includes(": Passed") || trimmed.includes("Execution successful")) return { type: "pass" as const, text: trimmed };
    if (trimmed.includes(": Failed")) return { type: "fail" as const, text: trimmed };
    if (trimmed.includes("Error") || trimmed.includes("unreachable")) return { type: "warn" as const, text: trimmed };
    if (trimmed.startsWith("Result:")) return { type: "summary" as const, text: trimmed };
    return { type: "info" as const, text: trimmed };
  });
  return { lines };
};

const OutputLine = ({ type, text }: { type: string; text: string }) => {
  const colours: Record<string, string> = {
    pass: "text-green-400",
    fail: "text-red-400",
    warn: "text-yellow-400",
    summary: "text-white font-bold",
    info: "text-gray-400",
  };
  return <div className={`${colours[type] ?? "text-gray-400"} leading-5`}>{text}</div>;
};

// ----------------- Main Component -----------------
const Assessment = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const apiUrl = import.meta.env.VITE_API_BASE_URL;

  const session = loadSession(token);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assessmentData, setAssessmentData] = useState<AssessmentResponse | null>(null);
  const [activeQIndex, setActiveQIndex] = useState(session.activeQIndex ?? 0);
  const [languageMap, setLanguageMap] = useState<Record<number, string>>(session.languageMap ?? {});
  const [codeMap, setCodeMap] = useState<Record<number, Record<string, string>>>(session.codeMap ?? {});
  const [timeLeft, setTimeLeft] = useState(session.timeLeft ?? 3600);

  const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);
  const [isTestStarted, setIsTestStarted] = useState(!!document.fullscreenElement && (session.isTestStarted ?? false));
  const [hasBeenStarted, setHasBeenStarted] = useState(session.isTestStarted ?? false);
  const [tabWarnings, setTabWarnings] = useState(session.tabWarnings ?? 0);
  const [faceStatus, setFaceStatus] = useState<"Loading AI..." | "Good" | "No face detected" | "Multiple faces detected" | "Liveness Failed (Please blink)" | "Camera Required">("Loading AI...");
  const [isLocked, setIsLocked] = useState(false);
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);

  const [output, setOutput] = useState<string>("");
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customStdin, setCustomStdin] = useState("");
  const [isTestingCustom, setIsTestingCustom] = useState(false);

  const languageMapRef = useRef(languageMap);
  const codeMapRef = useRef(codeMap);
  const rawVideoStreamRef = useRef<MediaStream | null>(null);
  const isInternalDialogRef = useRef(false);
  const isTestStartedRef = useRef(isTestStarted);
  const faceStatusRef = useRef(faceStatus);
  const isLockedRef = useRef(false);

  useEffect(() => { languageMapRef.current = languageMap; }, [languageMap]);
  useEffect(() => { codeMapRef.current = codeMap; }, [codeMap]);
  useEffect(() => { isTestStartedRef.current = isTestStarted; }, [isTestStarted]);
  useEffect(() => { faceStatusRef.current = faceStatus; }, [faceStatus]);
  useEffect(() => { isLockedRef.current = isLocked; }, [isLocked]);

  const currentQuestion = assessmentData?.questions?.[activeQIndex];
  const currentLang = languageMap[activeQIndex] || currentQuestion?.starter_codes?.[0]?.language_name || "";

  // ----------------- Callbacks & Utilities -----------------
  const buildSubmissionsPayload = useCallback((questions: QuestionData[]) => {
    return questions
      .map((q, idx) => {
        const langForQ = languageMapRef.current[idx] || q.starter_codes?.[0]?.language_name || "";
        const codeForQ = codeMapRef.current[idx]?.[langForQ] ?? q.starter_codes?.find((sc) => sc.language_name === langForQ)?.code ?? "";
        if (!codeForQ || !langForQ) return null;
        return { question_id: q.id, language: langForQ, code: codeForQ };
      })
      .filter(Boolean);
  }, []);

  const saveAllCode = useCallback(async (reason: "autosave" | "proctoring_lock" | "tab_warning", lockReason?: string) => {
    if (!assessmentData) return;
    const submissions = buildSubmissionsPayload(assessmentData.questions);
    if (submissions.length === 0) return;
    
    await axios.post(`${apiUrl}/assessment/save`, {
      token, submissions, reason, lock_reason: lockReason
    }).catch(() => {});
  }, [assessmentData, token, apiUrl, buildSubmissionsPayload]);

  const saveAllCodeRef = useRef(saveAllCode);
  useEffect(() => { saveAllCodeRef.current = saveAllCode; }, [saveAllCode]);

  const handleSubmit = useCallback(async (isAutoSubmit = false) => {
    if (isSubmitting || isSubmitted || !assessmentData) return;
    
    if (!isAutoSubmit) {
      isInternalDialogRef.current = true;
      const confirmed = window.confirm("Are you sure you want to submit? You cannot make changes after submission.");
      setTimeout(() => { isInternalDialogRef.current = false; isAwayRef.current = false; }, 500);
      if (!confirmed) return;
    }

    setIsSubmitting(true);
    await saveAllCode("autosave");

    try {
      await Promise.all(
        assessmentData.questions.map((q, idx) => {
          const langForQ = languageMapRef.current[idx] || q.starter_codes?.[0]?.language_name || "";
          const codeForQ = codeMapRef.current[idx]?.[langForQ] ?? q.starter_codes?.find((sc) => sc.language_name === langForQ)?.code ?? "";

          return axios.post(`${apiUrl}/assessment/run`, {
            token, question_id: q.id, language: langForQ, code: codeForQ, last_submission: true,
          }).catch(() => {});
        })
      );
      try{await axios.post(`${apiUrl}/assessment/complete?token=${token}`);}
      catch (err) {console.error("Failed to mark assessment complete:", err);}
    } finally {
      localStorage.removeItem(SESSION_KEY(token));
      setIsSubmitting(false);
      setIsSubmitted(true);
      if (document.fullscreenElement) document.exitFullscreen().catch(console.error);
      if (rawVideoStreamRef.current) {
        rawVideoStreamRef.current.getTracks().forEach(track => track.stop());
      }
    }
  }, [isSubmitting, isSubmitted, assessmentData, token, apiUrl, saveAllCode]);

  // ----------------- Validation, Timers, Autosave -----------------
  useEffect(() => {
    document.title = "Assessment | NeoHire";
    if (!token || isSubmitted || isSubmitting) return;
    saveSession(token, { timeLeft, codeMap, activeQIndex, languageMap, isTestStarted, tabWarnings });
  }, [token, timeLeft, codeMap, activeQIndex, languageMap, isTestStarted, tabWarnings, isSubmitted, isSubmitting]);

  useEffect(() => {
    if (!token) { 
      setError("No assessment token provided."); 
      setLoading(false); 
      return; 
    }

    const validateToken = async () => {
      try {
        const response = await axios.get(`${apiUrl}/assessment/validate/${token}`);
        setAssessmentData(response.data);

        const currentSession = loadSession(token);

        if (response.data.duration_seconds !== undefined) {
          setTimeLeft(response.data.duration_seconds);
        }

        if (response.data.questions?.length > 0) {
          const dbCodeMap: Record<number, Record<string, string>> = {};
          const dbLanguageMap: Record<number, string> = {};
          let hasDbDrafts = false;

          response.data.questions.forEach((q: SavedQuestionData, idx: number) => {
            if (q.saved_code && q.saved_language) {
              dbCodeMap[idx] = { [q.saved_language]: q.saved_code };
              dbLanguageMap[idx] = q.saved_language;
              hasDbDrafts = true;
            }
          });

          const sessionHasCode = Object.keys(currentSession.codeMap ?? {}).length > 0;
          if (hasDbDrafts && !sessionHasCode) {
            setCodeMap(dbCodeMap);
            setLanguageMap(dbLanguageMap);
          }
        }
      } catch (err) {
        setError(axios.isAxiosError(err) ? err.response?.data?.detail || "Invalid or expired link." : "An unexpected error occurred.");
      } finally {
        setLoading(false);
      }
    };
    
    if(!isSubmitted && !isSubmitting){
        validateToken();
    }

  }, [token, apiUrl, isSubmitted, isSubmitting]);

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  useEffect(() => {
    let timer: number;
    if (isTestStarted && isFullscreen && !isLocked && !isSubmitted && !isSubmitting) {
      timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) { 
            clearInterval(timer); 
            handleSubmit(true); 
            return 0; 
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isTestStarted, isFullscreen, isLocked, isSubmitted, isSubmitting, handleSubmit]);

  useEffect(() => {
    if (!isTestStarted || isSubmitted || isSubmitting || !assessmentData) return;
    const autosave = setInterval(() => saveAllCode("autosave"), AUTOSAVE_INTERVAL_MS);
    return () => clearInterval(autosave);
  }, [isTestStarted, isSubmitted, isSubmitting, assessmentData, saveAllCode]);

  // ----------------- Tab & Focus Proctoring -----------------
  const tabWarningsRef = useRef(session.tabWarnings ?? 0);
  const isAwayRef = useRef(false);
  const cooldownRef = useRef(0);

  useEffect(() => {
    if ((!isTestStarted && !hasBeenStarted) || isLocked || isSubmitted || isSubmitting) return;

    const handleLeave = () => {
      if (isLockedRef.current) return;
      if (isAwayRef.current || isInternalDialogRef.current) return;
      if (Date.now() - cooldownRef.current < 2000) return;

      isAwayRef.current = true;
      tabWarningsRef.current += 1;
      const currentWarnings = tabWarningsRef.current;
      setTabWarnings(currentWarnings);

      if (currentWarnings >= MAX_WARNINGS) {
        if (isLockedRef.current) return;
        isLockedRef.current = true;
        saveAllCode("proctoring_lock", "tab_switch_limit_exceeded").finally(() => { document.exitFullscreen?.().catch(() => {}); });
        isInternalDialogRef.current = true;
        alert(`SECURITY VIOLATION: You exceeded ${MAX_WARNINGS} focus/tab switches. Assessment locked.`);
        isInternalDialogRef.current = false;
        setIsLocked(true);
      } else {
        saveAllCode("tab_warning");
        isInternalDialogRef.current = true; 
        alert(`Proctoring Warning: You clicked away from the assessment! (Warning ${currentWarnings} of ${MAX_WARNINGS})`);
        isInternalDialogRef.current = false;
        cooldownRef.current = Date.now(); 
      }
    };

    const handleReturn = () => {
      if (isInternalDialogRef.current) return;
      isAwayRef.current = false;
    };

    const handleVisibilityChange = () => document.hidden ? handleLeave() : handleReturn();
    const handleBlur = () => handleLeave();
    const handleFocus = () => handleReturn();

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, [isTestStarted, isLocked, isSubmitted, isSubmitting, saveAllCode, hasBeenStarted]);

  // ----------------- 3D Webcam Liveness Detection (FaceMesh + EAR) -----------------
  useEffect(() => {
    if (isLocked || isSubmitted || isSubmitting) return;
    
    let interval: ReturnType<typeof setInterval>;
    let isChecking = false;
    let violationStartTime: number | null = null;
    let lastBlinkTime: number = Date.now();
    let hiddenVideo: HTMLVideoElement | null = null;
    let detector: faceLandmarksDetection.FaceLandmarksDetector | null = null;
    
    const setupCameraAndModel = async () => {
      try {
        await tf.setBackend('webgl');
        await tf.ready();
        
        const model = faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh;
        detector = await faceLandmarksDetection.createDetector(model, {
          runtime: 'tfjs',
          refineLandmarks: true,
          maxFaces: 2,
        });

        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        rawVideoStreamRef.current = stream;
        setVideoStream(stream);

        hiddenVideo = document.createElement('video');
        hiddenVideo.style.position = 'absolute';
        hiddenVideo.style.top = '-9999px';
        hiddenVideo.style.opacity = '0';
        hiddenVideo.width = 640;
        hiddenVideo.height = 480;
        hiddenVideo.autoplay = true;
        hiddenVideo.muted = true;
        hiddenVideo.playsInline = true;
        
        document.body.appendChild(hiddenVideo);
        hiddenVideo.srcObject = stream;

        hiddenVideo.onloadeddata = async () => {
            try { await hiddenVideo?.play(); } 
            catch (e) { console.error("Autoplay prevented", e); }
            
            interval = setInterval(async () => {
              if (hiddenVideo && hiddenVideo.readyState >= 2 && !isChecking && detector) {
                isChecking = true;
                try {
                  const faces = await detector.estimateFaces(hiddenVideo, { flipHorizontal: false });
                  
                  if (faces.length === 1) {
                    const keypoints = faces[0].keypoints;
                    const leftEyeIndices = [362, 385, 387, 263, 373, 380];
                    const rightEyeIndices = [33, 160, 158, 133, 153, 144];

                    const leftEye = leftEyeIndices.map(i => keypoints[i]);
                    const rightEye = rightEyeIndices.map(i => keypoints[i]);

                    const avgEAR = (calculateEAR(leftEye) + calculateEAR(rightEye)) / 2.0;

                    if (avgEAR < BLINK_THRESHOLD) lastBlinkTime = Date.now();

                    violationStartTime = null;
                    if (Date.now() - lastBlinkTime > LIVENESS_TIMEOUT_MS) {
                      setFaceStatus("Liveness Failed (Please blink)");
                    } else {
                      setFaceStatus("Good");
                    }

                  } else {
                    setFaceStatus(faces.length === 0 ? "No face detected" : "Multiple faces detected");
    
                    if (isTestStartedRef.current) {
                      if (violationStartTime === null) {
                        violationStartTime = Date.now();
                      } else if (Date.now() - violationStartTime > 30000) {
                        if (isLockedRef.current) return;
                        isLockedRef.current = true;
                        saveAllCodeRef.current("proctoring_lock", faceStatusRef.current).finally(() => {
                          document.exitFullscreen?.().catch(console.error);
                        });
                        isInternalDialogRef.current = true;
                        alert(`SECURITY VIOLATION: Face/Liveness verification failed for over 30 seconds.`);
                        isInternalDialogRef.current = false;
                        setIsLocked(true);
                      }
                    }
                  }
                } catch (err) {
                  console.error("Face detection failed:", err);
                } finally {
                  isChecking = false;
                }
              }
            }, 150); 
        };
      } catch (err) {
        console.error("Camera access denied or AI failed to load", err);
        setFaceStatus("Camera Required");
      }
    };

    setupCameraAndModel();

    return () => {
      clearInterval(interval);
      if (detector) {
        detector.dispose(); 
      }
      if (rawVideoStreamRef.current) {
        rawVideoStreamRef.current.getTracks().forEach(t => t.stop());
      }
      if (hiddenVideo && document.body.contains(hiddenVideo)) {
        document.body.removeChild(hiddenVideo);
      }
    };
  }, [isLocked, isSubmitted, isSubmitting]);

  // ----------------- UI Handlers -----------------
  const enterFullscreen = async () => {
    if (faceStatus !== "Good") {
      isInternalDialogRef.current = true;
      alert("Please ensure your face is clearly visible and you blink naturally before starting.");
      isInternalDialogRef.current = false;
      return;
    }
    try {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
      setIsTestStarted(true);
      setHasBeenStarted(true);
    } catch {
      isInternalDialogRef.current = true;
      alert("Please allow full-screen mode to begin the assessment.");
      isInternalDialogRef.current = false;
    }
  };

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const handlePreventCheat = (e: React.ClipboardEvent) => {
    e.preventDefault();
    isInternalDialogRef.current = true;
    alert("Copying and pasting is disabled during this assessment.");
    isInternalDialogRef.current = false;
  };

  const clearSessionandLocalData = async () => {
    localStorage.removeItem(SESSION_KEY(token));
    sessionStorage.clear();
    window.close();
    setTimeout(() => {
      window.location.href = "/";
    }, 1000);
  };


  const getCurrentCode = (qIndex: number, lang: string) => {
    if (!assessmentData?.questions?.[qIndex] || !lang) return "";
    if (codeMap[qIndex]?.[lang] !== undefined) return codeMap[qIndex][lang];
    return assessmentData.questions[qIndex].starter_codes?.find((sc) => sc.language_name === lang)?.code ?? "# Write your code here...";
  };

  const getMonacoLanguage = (lang: string) => {
    if (!lang) return "plaintext";

    const matchedStub = Object.values(judge0Stubs).find(
      (stub) => stub.name.toLowerCase() === lang.toLowerCase() || stub.monaco_language.toLowerCase() === lang.toLowerCase()
    );

    if (matchedStub) return matchedStub.monaco_language;

    const key = lang.toLowerCase() as keyof typeof judge0Stubs;
    return judge0Stubs[key] ? judge0Stubs[key].monaco_language : "plaintext";
  };

  const handleEditorChange = (value: string | undefined) => {
    setCodeMap((prev) => ({
      ...prev,
      [activeQIndex]: { ...prev[activeQIndex], [currentLang]: value ?? "" },
    }));
  };

  const handleRunCode = async () => {
    if (!currentQuestion) return;
    setIsRunning(true);
    setOutput("Running against test cases...");
    
    try {
      const response = await axios.post(`${apiUrl}/assessment/run`, {
        token, question_id: currentQuestion.id, language: currentLang, code: getCurrentCode(activeQIndex, currentLang), last_submission: false,
      });
      setOutput(response.data.console_output);
    } catch (err: unknown) {
      setOutput(`Error: ${axios.isAxiosError(err) ? err.response?.data?.detail || "Failed to reach server." : "Failed to reach server."}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleCustomRun = async () => {
    if (!currentQuestion) return;
    setIsTestingCustom(true);
    setOutput("Running with custom input...");
    
    try {
      const response = await axios.post(`${apiUrl}/assessment/test`, {
        token, question_id: currentQuestion.id, language: currentLang, code: getCurrentCode(activeQIndex, currentLang), custom_stdin: customStdin,
      });
      setOutput(response.data.console_output);
    } catch (err: unknown) {
      setOutput(`Error: ${axios.isAxiosError(err) ? err.response?.data?.detail || "Failed to reach server." : "Failed to reach server."}`);
    } finally {
      setIsTestingCustom(false);
    }
  };

  // ----------------- Render Block -----------------
  if (loading) return <div className="min-h-screen bg-gray-950 flex justify-center items-center text-[#1DB954] text-xl animate-pulse">Validating secure link...</div>;

  if (isSubmitted) return (
    <div className="min-h-screen bg-gray-950 flex justify-center items-center p-4">
      <div className="bg-green-900/20 border border-green-800 rounded-lg p-10 text-center text-green-400 shadow-2xl max-w-lg">
        <h3 className="text-2xl font-bold mb-2 uppercase tracking-widest">Assessment Submitted</h3>
        <p className="text-gray-300">Your responses have been recorded. You may close this tab.</p>
        <button onClick={() => clearSessionandLocalData()} className="mt-4 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded font-semibold">
          Return Home
        </button>
      </div>
    </div>
  );

  if (error) return <div className="min-h-screen bg-gray-950 flex justify-center items-center p-4"><div className="bg-red-900/20 text-red-500 border border-red-900 rounded-xl p-8 max-w-lg text-center"><h2 className="text-2xl font-bold mb-2">Access Denied</h2><p>{error}</p>        <button onClick={() => clearSessionandLocalData()} className="mt-4 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded font-semibold">
          Return Home
        </button></div></div>;
        
  if (isLocked) return <div className="min-h-screen bg-gray-950 flex justify-center items-center p-4"><div className="bg-red-900/20 border border-red-900 rounded-lg p-10 text-center text-red-500 shadow-2xl max-w-lg"><h3 className="text-2xl font-bold mb-2 uppercase tracking-widest">Assessment Locked</h3><p className="text-gray-300">Session terminated due to proctoring violations.</p><button onClick={() => clearSessionandLocalData()} className="mt-4 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded font-semibold">
          Return Home
        </button></div></div>;
  
  const { lines: outputLines } = formatOutput(output);

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col text-white" onCopy={handlePreventCheat} onPaste={handlePreventCheat}>
      
      {/* Submitting Overlay */}
      {isSubmitting && (
        <div className="fixed inset-0 z-50 bg-gray-950 flex flex-col items-center justify-center p-4">
          <svg className="animate-spin h-16 w-16 text-[#1DB954] mb-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <h3 className="text-2xl font-bold uppercase tracking-widest">Submitting Assessment</h3>
          <p className="text-gray-400 mt-2">Evaluating test cases and saving your final code. Please do not close the tab.</p>
        </div>
      )}

      {/* Calibration Screen */}
      {(!isTestStarted || !isFullscreen) && !isSubmitting && !isSubmitted && (
        <div className="fixed inset-0 z-40 bg-gray-950/95 backdrop-blur-md flex flex-col items-center justify-center text-center p-4">
          <div className="bg-gray-900 border border-gray-700 p-8 rounded-3xl shadow-2xl max-w-xl w-full flex flex-col items-center">
            <h1 className="text-3xl font-bold text-white mb-2">
              {!isTestStarted ? "Ready to Start?" : "Assessment Paused"}
            </h1>
            <p className="text-gray-400 text-sm mb-8 text-center px-4">
              This assessment requires Full-Screen mode and continuous Liveness Verification.
            </p>
            
            {assessmentData && (
              <div className="grid grid-cols-3 gap-4 w-full mb-8">
                <div className="bg-gray-800/40 rounded-xl p-4 border border-gray-700/50 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold mb-1">Role</span>
                  <span className="text-sm font-bold text-gray-200 line-clamp-2" title={assessmentData.job_title}>
                    {assessmentData.job_title}
                  </span>
                </div>
                <div className="bg-gray-800/40 rounded-xl p-4 border border-gray-700/50 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold mb-1">Questions</span>
                  <span className="text-xl font-bold text-white">
                    {assessmentData.questions?.length || 0}
                  </span>
                </div>
                <div className="bg-gray-800/40 rounded-xl p-4 border border-gray-700/50 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold mb-1">
                    {!isTestStarted ? "Time Limit" : "Time Left"}
                  </span>
                  <span className={`text-xl font-bold ${timeLeft < 300 ? "text-red-500 animate-pulse" : "text-[#1DB954]"}`}>
                    {formatTime(timeLeft)}
                  </span>
                </div>
              </div>
            )}

            {/* Camera Block */}
            <div className={`relative w-full max-w-70 aspect-video mb-8 bg-gray-800 rounded-2xl overflow-hidden border-4 transition-all duration-300 ${faceStatus === "Good" ? "border-[#1DB954]" : "border-red-500 animate-pulse shadow-[0_0_20px_rgba(239,68,68,0.4)]"}`}>
              <video autoPlay muted playsInline className="w-full h-full object-cover transform scale-x-[-1]" ref={(el) => { if (el && videoStream) el.srcObject = videoStream; }} />
              <div className="absolute bottom-3 left-0 w-full flex justify-center">
                <span className={`px-4 py-1.5 rounded-full text-xs uppercase tracking-widest font-bold shadow-lg ${faceStatus === "Good" ? "bg-[#1DB954] text-black" : "bg-red-600 text-white"}`}>
                  {faceStatus}
                </span>
              </div>
            </div>

            <button 
              onClick={enterFullscreen} 
              disabled={faceStatus !== "Good"}
              className={`w-full py-4 text-lg font-bold rounded-xl shadow-lg transition-all ${faceStatus === "Good" ? "bg-[#1DB954] text-black hover:bg-green-400 hover:scale-[1.02]" : "bg-gray-800 text-gray-500 cursor-not-allowed"}`}
            >
              {!isTestStarted ? "Start Assessment" : "Resume Assessment"}
            </button>
          </div>
        </div>
      )}

      {/* Floating Warning */}
      {isTestStarted && isFullscreen && faceStatus !== "Good" && !isSubmitting && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 bg-red-600 px-6 py-2 rounded-full font-bold shadow-2xl z-50 animate-bounce">
          Proctoring Alert: {faceStatus}
        </div>
      )}

      <div className={(!isTestStarted || !isFullscreen || isSubmitting) ? "blur-sm pointer-events-none" : "flex-1 flex flex-col relative"}>
        
        {/* PIP Video */}
        {isTestStarted && isFullscreen && faceStatus !== "Good" && !isSubmitting && (
          <div className="fixed bottom-6 right-6 w-32 h-24 z-40 rounded-lg overflow-hidden border-2 shadow-2xl transition-colors border-red-500 animate-pulse">
             <video autoPlay muted playsInline className="w-full h-full object-cover" ref={(el) => { if (el && videoStream) el.srcObject = videoStream; }} />
          </div>
        )}

        {/* Header */}
        <div className="bg-gray-900 border-b border-gray-800 px-6 py-3 flex justify-between items-center sticky top-0 z-10">
          <h1 className="text-xl font-bold">{assessmentData?.job_title} Assessment</h1>
          <div className="flex items-center gap-4">
            <div className={`font-mono text-xl font-bold ${timeLeft < 300 ? "text-red-500 animate-pulse" : "text-gray-300"}`}>
              {formatTime(timeLeft)}
            </div>
            <button onClick={() => handleSubmit(false)} disabled={isSubmitting} className={`px-6 py-2 rounded font-bold transition-colors ${isSubmitting ? "bg-gray-500 text-gray-300 cursor-not-allowed" : "bg-white hover:bg-gray-200 text-black"}`}>
              {isSubmitting ? "Submitting..." : "Submit Assessment"}
            </button>
          </div>
        </div>

        {/* Question Tabs */}
        <div className="flex gap-2 p-2 bg-gray-900 border-b border-gray-800 overflow-x-auto">
          {assessmentData?.questions?.map((q, idx) => (
            <button 
              key={q.id} 
              onClick={() => setActiveQIndex(idx)} 
              className={`px-4 py-2 rounded text-sm font-semibold transition-colors whitespace-nowrap ${activeQIndex === idx ? "bg-[#1DB954] text-black" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}
            >
              Question {idx + 1}
            </button>
          ))}
        </div>

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col md:flex-row h-[calc(100vh-110px)]">
          
            {/* Question Description */}
            <div className="md:w-1/3 bg-gray-900 border-r border-gray-800 p-6 overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-2xl font-bold">{currentQuestion?.title || "No Questions Assigned"}</h2>
              <span className="text-xs px-2 py-1 rounded bg-purple-900/30 text-purple-400 border border-purple-800">{currentQuestion?.difficulty || "N/A"}</span>
            </div>
            <h3 className="text-sm font-semibold mb-2 text-[#1DB954] uppercase tracking-wider">Description</h3>
            <p className="text-gray-300 mb-6 whitespace-pre-wrap leading-relaxed">{currentQuestion?.description || "No coding challenges attached."}</p>
            
            {currentQuestion?.example && (
              <div className="mb-6">
              <h3 className="text-sm font-semibold mb-2 text-[#1DB954] uppercase tracking-wider">Example Input/Output</h3>
              <div className="bg-gray-950 border border-gray-800 p-4 rounded-lg text-green-400 font-mono text-sm whitespace-pre-wrap">
                {currentQuestion.example}
              </div>
              </div>
            )}
            </div>

          {/* Editor & Console Area */}
          <div className="md:w-2/3 flex flex-col bg-gray-950">
            <div className="bg-gray-800 px-4 py-2 border-b border-gray-700 flex justify-end">
            <select 
              value={currentLang}
              onChange={(e) => setLanguageMap(prev => ({ ...prev, [activeQIndex]: e.target.value }))}
              className="bg-gray-900 text-white border border-gray-700 text-sm rounded px-3 py-1 focus:outline-none focus:border-[#1DB954]"
            >
              {currentQuestion?.starter_codes?.map((sc, idx) => {
                const matchedStub = Object.values(judge0Stubs).find(
                  (stub) => stub.name.toLowerCase() === sc.language_name.toLowerCase() || stub.monaco_language.toLowerCase() === sc.language_name.toLowerCase()
                ) || judge0Stubs[sc.language_name.toLowerCase() as keyof typeof judge0Stubs];
                
                return (
                  <option key={idx} value={sc.language_name}>
                    {matchedStub ? matchedStub.name : sc.language_name}
                  </option>
                );
              })}
            </select>
            </div>

            <div className="flex-1 relative pt-2">
              <Editor height="100%" language={getMonacoLanguage(currentLang)} theme="vs-dark" value={getCurrentCode(activeQIndex, currentLang)} onChange={handleEditorChange} options={{ minimap: { enabled: false }, fontSize: 14, wordWrap: "on" }} />
            </div>

            {showCustomInput && (
              <div className="border-t border-gray-700 bg-gray-900 flex flex-col">
                <div className="flex justify-between items-center px-4 py-2 bg-gray-800 border-b border-gray-700">
                  <span className="text-xs font-semibold text-gray-300 uppercase tracking-wider">Custom Input (stdin)</span>
                  <button onClick={() => setShowCustomInput(false)} className="text-gray-500 hover:text-gray-300 text-xs">Hide</button>
                </div>
                <textarea value={customStdin} onChange={(e) => setCustomStdin(e.target.value)} placeholder="Enter your custom input here..." className="bg-gray-900 text-gray-200 font-mono text-sm p-3 h-24 resize-none focus:outline-none placeholder-gray-600" />
              </div>
            )}

            {/* Console Bottom Bar */}
            <div className="h-52 bg-gray-900 flex flex-col border-t border-gray-800">
              <div className="flex justify-between items-center px-4 py-2 bg-gray-800 border-b border-gray-700">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-gray-300">Console</span>
                  <button onClick={() => setShowCustomInput((v) => !v)} className="text-xs text-gray-400 hover:text-white border border-gray-600 hover:border-gray-400 px-2 py-0.5 rounded transition-colors">
                    {showCustomInput ? "Hide Input" : "Custom Input"}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {showCustomInput && (
                    <button onClick={handleCustomRun} disabled={isTestingCustom || isRunning} className={`text-xs font-bold px-3 py-1.5 rounded transition-colors border ${isTestingCustom ? "border-gray-600 text-gray-500 cursor-not-allowed" : "border-[#1DB954] text-[#1DB954] hover:bg-[#1DB954] hover:text-black"}`}>
                      {isTestingCustom ? "Running..." : "Run Input"}
                    </button>
                  )}
                  <button onClick={handleRunCode} disabled={isRunning || isTestingCustom} className={`text-xs text-black font-bold px-4 py-1.5 rounded transition-colors ${isRunning ? "bg-green-700 cursor-not-allowed" : "bg-[#1DB954] hover:bg-green-400"}`}>
                    {isRunning ? "Running..." : "Run Tests"}
                  </button>
                </div>
              </div>
              <div className="p-4 font-mono text-sm overflow-y-auto flex-1 space-y-0.5">
                {output === "" ? <span className="text-gray-600">Console output will appear here...</span> : outputLines.map((line, i) => <OutputLine key={i} type={line.type} text={line.text} />)}
              </div>
            </div>
            
          </div>
        </main>
      </div>
    </div>
  );
};

export default Assessment;