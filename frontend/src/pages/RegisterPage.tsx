import { Check, Eye, EyeOff, X } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { AuthLayout } from "../layouts/AuthLayout";
import { extractErrorMessage } from "../services/api";

function getPasswordChecks(pw: string) {
  return {
    minLength: pw.length >= 8,
    hasUpper: /[A-Z]/.test(pw),
    hasLower: /[a-z]/.test(pw),
    hasNumber: /\d/.test(pw),
    hasSpecial: /[^A-Za-z0-9]/.test(pw),
  };
}

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const checks = useMemo(() => getPasswordChecks(password), [password]);
  const strengthScore = Object.values(checks).filter(Boolean).length;
  const strengthMeta =
    strengthScore <= 2
      ? { label: "Weak", color: "bg-rose-500", text: "text-rose-600" }
      : strengthScore === 3
      ? { label: "Fair", color: "bg-amber-500", text: "text-amber-600" }
      : strengthScore === 4
      ? { label: "Good", color: "bg-blue-500", text: "text-blue-600" }
      : { label: "Strong", color: "bg-emerald-500", text: "text-emerald-600" };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!fullName.trim()) {
      setErrorMsg("Please enter your full name.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }
    if (!checks.hasUpper || !checks.hasLower || !checks.hasNumber) {
      setErrorMsg("Password must include uppercase, lowercase, and at least one number.");
      return;
    }
    if (password !== passwordConfirm) {
      setErrorMsg("Password and confirm password do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        password_confirm: passwordConfirm,
      });
      showToast("Vault created! Starter collections have been set up.", "success");
      navigate("/dashboard");
    } catch (err) {
      const msg = extractErrorMessage(err, "Registration failed.");
      setErrorMsg(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Create your Memory Vault" subtitle="Private by default with starter categories included.">
      {errorMsg && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-navy-800">Full Name *</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Aarav Mehta"
            className="input-field"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-navy-800">Email Address *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="aarav@example.com"
            className="input-field"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-navy-800">Password *</label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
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

          {password && (
            <div className="mt-2 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-slate-500">Password Strength</span>
                <span className={strengthMeta.text}>{strengthMeta.label}</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className={`h-1.5 rounded-full transition-all ${
                      strengthScore >= n ? strengthMeta.color : "bg-lavender-100 dark:bg-slate-800"
                    }`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1 text-[11px]">
                {[
                  { ok: checks.minLength, label: "8+ characters" },
                  { ok: checks.hasUpper, label: "Uppercase letter" },
                  { ok: checks.hasLower, label: "Lowercase letter" },
                  { ok: checks.hasNumber, label: "Number (0–9)" },
                ].map((item) => (
                  <span
                    key={item.label}
                    className={`inline-flex items-center gap-1 ${item.ok ? "text-emerald-600" : "text-slate-400"}`}
                  >
                    {item.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                    {item.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-navy-800">Confirm Password *</label>
          <div className="relative">
            <input
              type={showConfirmPassword ? "text" : "password"}
              required
              minLength={8}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              placeholder="Repeat password"
              className="input-field pr-10"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((s) => !s)}
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800"
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {passwordConfirm && password !== passwordConfirm && (
            <p className="mt-1 text-[11px] font-semibold text-rose-600">Passwords do not match.</p>
          )}
        </div>

        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? "Creating Vault..." : "Create Account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-navy-800 hover:text-lavender-600">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
