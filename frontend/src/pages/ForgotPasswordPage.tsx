import { Eye, EyeOff } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "../hooks/useToast";
import { AuthLayout } from "../layouts/AuthLayout";
import { extractErrorMessage } from "../services/api";
import { authService } from "../services/authService";

export function ForgotPasswordPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState<"request" | "confirm">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [devTokenNotice, setDevTokenNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await authService.requestPasswordReset(email.trim());
      showToast(res.detail, "success");
      if (res.dev_reset_token) {
        setToken(res.dev_reset_token);
        setDevTokenNotice(res.dev_reset_token);
      }
      setStep("confirm");
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to request reset token."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await authService.confirmPasswordReset(token.trim(), newPassword);
      showToast(res.detail, "success");
      navigate("/login");
    } catch (err) {
      showToast(extractErrorMessage(err, "Invalid or expired reset token."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle={step === "request" ? "Enter your account email to receive a reset token." : "Enter the reset token and your new password."}
    >
      {step === "request" ? (
        <form onSubmit={handleRequest} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">Account Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-field"
            />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? "Sending Token..." : "Request Reset Token"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-4">
          {devTokenNotice && (
            <div className="rounded-xl border border-lavender-300 bg-lavender-50 p-3 text-xs text-navy-800">
              <span className="font-bold">Development Reset Token:</span>{" "}
              <code className="break-all font-mono">{devTokenNotice}</code>
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">Reset Token</label>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your token"
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">New Password</label>
            <div className="relative">
              <input
                type={showNewPassword ? "text" : "password"}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="input-field pr-10"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((s) => !s)}
                aria-label={showNewPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? "Updating..." : "Set New Password"}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-slate-600">
        Remembered your password?{" "}
        <Link to="/login" className="font-semibold text-navy-800 hover:text-lavender-600">
          Back to Sign In
        </Link>
      </p>
    </AuthLayout>
  );
}
