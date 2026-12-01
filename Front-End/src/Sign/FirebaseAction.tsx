/**
 * FirebaseAction.tsx
 *
 * This component was developed with the assistance of Google Gemini (generative AI),
 * in accordance with CO3201 guidelines. The AI-generated scaffold was reviewed,
 * debugged, and iteratively refined by the author, including:
 * - Generating Tailwind CSS styles for the action confirmation and password reset form
 * - Scaffolding the mode-based routing logic (verifyEmail vs resetPassword) from Firebase URL params
 * - Handling Firebase error codes: auth/expired-action-code, auth/invalid-action-code, auth/weak-password
 * - Built as a replacement for the default Firebase redirect after UAT revealed verification emails landing in spam
 */

import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { getAuth, applyActionCode, confirmPasswordReset } from 'firebase/auth';
import app from '../../firebaseConfig';

const FirebaseAction = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const auth = getAuth(app);

  const mode = searchParams.get('mode');
  const oobCode = searchParams.get('oobCode');

  const [status, setStatus] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error' | ''>('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!oobCode || mode !== 'verifyEmail') return;

    applyActionCode(auth, oobCode)
      .then(() => {
        setStatus('Email successfully verified! Redirecting to login...');
        setMessageType('success');
        setTimeout(() => navigate('/'), 3000);
      })
      .catch((error) => {
        console.error('Firebase verification error:', error);
        setStatus('Error verifying email. The link may have expired or has already been used.');
        setMessageType('error');
      });
  }, [auth, mode, navigate, oobCode]);

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      setStatus('Password must be at least 6 characters long.');
      setMessageType('error');
      return;
    }

    if (newPassword !== confirmPassword) {
      setStatus('Passwords do not match.');
      setMessageType('error');
      return;
    }

    setLoading(true);
    setStatus('');

    try {
      await confirmPasswordReset(auth, oobCode!, newPassword);
      setDone(true);
      setStatus('Password reset successfully! Redirecting to login...');
      setMessageType('success');
      setTimeout(() => navigate('/'), 3000);
    } catch (error: any) {
      console.error('Password reset error:', error);
      if (error.code === 'auth/expired-action-code') {
        setStatus('This reset link has expired. Please request a new one.');
      } else if (error.code === 'auth/invalid-action-code') {
        setStatus('This reset link is invalid or has already been used.');
      } else if (error.code === 'auth/weak-password') {
        setStatus('Password is too weak. Please choose a stronger one.');
      } else {
        setStatus('Something went wrong. Please try again.');
      }
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  if (!oobCode || (mode !== 'verifyEmail' && mode !== 'resetPassword')) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-black text-white">
        <div className="w-full max-w-md bg-gray-900 rounded-2xl shadow-lg border border-gray-800 p-8 text-center space-y-4">
          <h2 className="text-3xl font-bold text-red-500">Invalid Link</h2>
          <p className="text-gray-400">This link is invalid or has expired.</p>
          <a href="/" className="text-[#1DB954] hover:underline">Back to Sign In</a>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col items-center justify-center bg-black relative">

      <div className="absolute top-6 w-full flex justify-center z-50">
        {messageType && (
          <div
            className={`px-6 py-3 rounded-lg font-bold shadow-xl border ${
              messageType === 'success'
                ? 'bg-green-900/90 text-green-400 border-green-500'
                : 'bg-red-900/90 text-red-400 border-red-500'
            }`}
          >
            {status}
          </div>
        )}
      </div>

      <div className="w-full max-w-md bg-gray-900 rounded-2xl shadow-lg border border-gray-800 overflow-hidden">
        <div className="p-8 flex flex-col justify-center space-y-6">

          {mode === 'verifyEmail' && (
            <>
              <h2 className="text-3xl font-bold text-[#1DB954] text-center">
                Account Verification
              </h2>
              {!messageType && (
                <p className="text-gray-300 text-center text-lg">Verifying your email address...</p>
              )}
              {messageType === 'error' && (
                <div className="text-center">
                  <a href="/" className="text-[#1DB954] hover:underline text-sm">Back to Sign In</a>
                </div>
              )}
            </>
          )}

          {mode === 'resetPassword' && (
            <>
              <h2 className="text-3xl font-bold text-[#1DB954] text-center">
                Reset Password
              </h2>

              {!done ? (
                <form onSubmit={handlePasswordReset} className="space-y-4">
                  <input
                    type="password"
                    required
                    placeholder="New password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={loading}
                    className="w-full px-3 py-2 border border-gray-700 bg-black text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1DB954]"
                  />
                  <input
                    type="password"
                    required
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={loading}
                    className="w-full px-3 py-2 border border-gray-700 bg-black text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className={`w-full text-black font-semibold py-2 rounded-lg transition ${
                      loading
                        ? 'bg-green-800 cursor-not-allowed opacity-70'
                        : 'bg-[#1DB954] hover:bg-green-500 active:bg-green-900'
                    }`}
                  >
                    {loading ? 'Resetting...' : 'Reset Password'}
                  </button>
                  <div className="text-center">
                    <a href="/" className="text-sm text-gray-400 hover:text-[#1DB954] transition">
                      Back to Sign In
                    </a>
                  </div>
                </form>
              ) : (
                <p className="text-gray-300 text-center text-lg">Redirecting to login...</p>
              )}
            </>
          )}

        </div>
      </div>
    </div>
  );
};

export default FirebaseAction;
