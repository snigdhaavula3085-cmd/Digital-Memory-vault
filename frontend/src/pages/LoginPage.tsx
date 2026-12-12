import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { AuthLayout } from "../layouts/AuthLayout";
import { extractErrorMessage } from "../services/api";

export function LoginPage() {
  const { login, verify2FALogin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await login(email.trim(), password, rememberMe);
      if (res.requires_2fa && res.challenge_token) {
        setChallengeToken(res.challenge_token);
        showToast("Enter your 6-digit 2FA authenticator code.", "info");
        return;
      }
      showToast("Welcome back to your Digital Memory Vault.", "success");
      navigate("/dashboard");
    } catch (err) {
      const msg = extractErrorMessage(err, "Invalid email or password.");
      setErrorMsg(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify2FA = async (e: FormEvent) => {
    e.preventDefault();
    if (!challengeToken) return;
    setErrorMsg("");
    setSubmitting(true);
    try {
      await verify2FALogin(challengeToken, otpCode.trim(), rememberMe);
      showToast("Two-factor verification succeeded. Welcome back!", "success");
      navigate("/dashboard");
    } catch (err) {
      const msg = extractErrorMessage(err, "Invalid 6-digit verification code.");
      setErrorMsg(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Sign in to your vault" subtitle="Access your encrypted memories, timeline, and reminders.">
      {errorMsg && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {challengeToken ? (
        <form onSubmit={handleVerify2FA} className="space-y-4">
          <div className="rounded-xl border border-lavender-200 bg-lavender-50 p-4 text-xs text-navy-800 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center gap-2 font-bold">
              <ShieldCheck className="h-4 w-4 text-lavender-600" />
              Two-Factor Authentication Required
            </div>
            <p className="mt-1 text-slate-600">Enter the 6-digit code from your authenticator app.</p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">6-Digit Verification Code</label>
            <input
              type="text"
              required
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="123456"
              className="input-field text-center tracking-widest text-base font-bold"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? "Verifying..." : "Verify & Sign In"}
          </button>

          <button
            type="button"
            onClick={() => {
              setChallengeToken(null);
              setOtpCode("");
            }}
            className="btn-secondary w-full text-xs"
          >
            Back to Login
          </button>
        </form>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-field"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-navy-800">Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold text-lavender-600 hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-lavender-300 text-navy-800"
            />
            Remember me on this device
          </label>

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? "Unlocking Vault..." : "Sign In"}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-slate-600">
        New here?{" "}
        <Link to="/register" className="font-semibold text-navy-800 hover:text-lavender-600">
          Create your vault account
        </Link>
      </p>
    </AuthLayout>
  );
}
