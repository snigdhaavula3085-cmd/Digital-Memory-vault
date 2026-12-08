import { useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { apiRequest } from "../api/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [step, setStep] = useState(1);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const requestReset = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiRequest("/auth/password-reset/", {
        method: "POST",
        body: { email },
        auth: false,
      });
      setMessage(res.detail);
      if (res.dev_reset_token) {
        setToken(res.dev_reset_token);
      }
      setStep(2);
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmReset = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiRequest("/auth/password-reset/confirm/", {
        method: "POST",
        body: { token, new_password: newPassword },
        auth: false,
      });
      setMessage(res.detail);
      setStep(3);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <KeyRound className="h-6 w-6 text-indigo-400" />
          <h1 className="text-xl font-bold text-white">Password Recovery</h1>
        </div>

        {message && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={requestReset} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Registered Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <button type="submit" className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white">
              Request Recovery Token
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={confirmReset} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Recovery Token</label>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">New Password</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <button type="submit" className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white">
              Reset Password
            </button>
          </form>
        )}

        <div className="mt-6 text-center text-xs">
          <Link to="/login" className="text-indigo-400 hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
