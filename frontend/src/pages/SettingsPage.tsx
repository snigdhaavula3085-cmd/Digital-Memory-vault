import {
  Camera,
  Cpu,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  User as UserIcon,
} from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";
import { useToast } from "../hooks/useToast";
import { aiService } from "../services/aiService";
import { extractErrorMessage } from "../services/api";
import { authService } from "../services/authService";
import { memoryService } from "../services/memoryService";
import { AIStatus, User } from "../types";
import { formatDate } from "../utils/format";

export function SettingsPage() {
  const { user, refreshProfile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [profileForm, setProfileForm] = useState({
    first_name: "",
    last_name: "",
    username: "",
    phone: "",
    location: "",
    bio: "",
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const [prefs, setPrefs] = useState({
    encrypt_sensitive_notes: true,
    allow_memory_sharing: true,
    enable_on_this_day_notifications: true,
    enable_reminder_notifications: true,
    enable_email_notifications: false,
    auto_ai_enrichment: true,
  });

  const [pwForm, setPwForm] = useState({ current_password: "", new_password: "" });
  const [showCurrPw, setShowCurrPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  // 2FA state
  const [twoFactorSetup, setTwoFactorSetup] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [disablePw, setDisablePw] = useState("");

  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [adminUsers, setAdminUsers] = useState<User[]>([]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        username: user.username || "",
        phone: user.phone || "",
        location: user.location || "",
        bio: user.bio || "",
      });
      setAvatarPreview(user.avatar_url || null);
      setPrefs({
        encrypt_sensitive_notes: user.encrypt_sensitive_notes,
        allow_memory_sharing: user.allow_memory_sharing,
        enable_on_this_day_notifications: user.enable_on_this_day_notifications,
        enable_reminder_notifications: user.enable_reminder_notifications,
        enable_email_notifications: user.enable_email_notifications,
        auto_ai_enrichment: user.auto_ai_enrichment,
      });
      if (user.role === "ADMIN") {
        authService.listAdminUsers().then(setAdminUsers).catch(() => {});
      }
    }
    aiService.getStatus().then(setAiStatus).catch(() => {});
  }, [user]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append("first_name", profileForm.first_name);
      fd.append("last_name", profileForm.last_name);
      fd.append("username", profileForm.username);
      fd.append("phone", profileForm.phone);
      fd.append("location", profileForm.location);
      fd.append("bio", profileForm.bio);
      fd.append("theme_preference", theme);
      Object.entries(prefs).forEach(([k, v]) => fd.append(k, String(v)));
      if (avatarFile) {
        fd.append("avatar", avatarFile);
      }

      await authService.updateProfile(fd);
      await refreshProfile();
      setAvatarFile(null);
      showToast("Profile and security preferences saved.", "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not update settings."), "error");
    }
  };

  const handleRemoveAvatar = async () => {
    try {
      await authService.updateProfile({ remove_avatar: true } as unknown as Partial<User>);
      await refreshProfile();
      setAvatarFile(null);
      setAvatarPreview(null);
      showToast("Profile picture removed.", "info");
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not remove picture."), "error");
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await authService.changePassword(pwForm.current_password, pwForm.new_password);
      setPwForm({ current_password: "", new_password: "" });
      showToast("Password changed successfully.", "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not change password."), "error");
    }
  };

  const handleSetup2FA = async () => {
    try {
      const res = await authService.setup2FA();
      setTwoFactorSetup(res);
      showToast("Add this secret to your authenticator app and enter the 6-digit code.", "info");
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not start 2FA setup."), "error");
    }
  };

  const handleVerify2FA = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await authService.verify2FASetup(otpInput.trim());
      setTwoFactorSetup(null);
      setOtpInput("");
      await refreshProfile();
      showToast("Two-Factor Authentication is now enabled!", "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Invalid 6-digit code."), "error");
    }
  };

  const handleDisable2FA = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await authService.disable2FA(disablePw);
      setDisablePw("");
      await refreshProfile();
      showToast("Two-Factor Authentication disabled.", "info");
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not disable 2FA."), "error");
    }
  };

  const handleExportBackup = async () => {
    try {
      const data = await memoryService.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `digital-memory-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Vault backup downloaded.", "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Backup export failed."), "error");
    }
  };

  const handleRestoreBackup = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await memoryService.restoreBackup(parsed);
      showToast(
        `Restored ${res.restored.memories} memories, ${res.restored.collections} collections, ${res.restored.reminders} reminders.`,
        "success"
      );
    } catch (err) {
      showToast(extractErrorMessage(err, "Invalid backup JSON file."), "error");
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Profile, Security & Settings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your profile picture, account details, 2FA security, light/dark theme, and vault backups.
          </p>
        </div>

        <button type="button" onClick={toggleTheme} className="btn-secondary text-xs">
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
        </button>
      </div>

      {/* Profile Picture + Account Info + Preferences */}
      <form onSubmit={handleSaveProfile} className="vault-card space-y-6 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between border-b border-lavender-100 pb-5 dark:border-slate-800">
          <div className="flex items-center gap-4">
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt="Profile avatar"
                className="h-20 w-20 rounded-2xl object-cover ring-2 ring-lavender-300"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-navy-900 text-2xl font-extrabold text-lavender-200">
                {(user?.first_name?.[0] || user?.username?.[0] || "U").toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
                <UserIcon className="h-4 w-4 text-lavender-600" />
                {user?.full_name || user?.username}
              </h2>
              <p className="text-xs text-slate-500">{user?.email}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Role: <span className="font-semibold text-navy-800">{user?.role}</span> · Joined{" "}
                {formatDate(user?.date_joined)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="btn-lavender cursor-pointer text-xs">
              <Camera className="h-4 w-4" /> Upload Photo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0] || null;
                  setAvatarFile(chosen);
                  if (chosen) setAvatarPreview(URL.createObjectURL(chosen));
                }}
              />
            </label>
            {avatarPreview && (
              <button type="button" onClick={handleRemoveAvatar} className="btn-secondary text-xs text-rose-600">
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-navy-800">First Name</label>
            <input
              type="text"
              value={profileForm.first_name}
              onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-navy-800">Last Name</label>
            <input
              type="text"
              value={profileForm.last_name}
              onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-navy-800">Username</label>
            <input
              type="text"
              value={profileForm.username}
              onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-navy-800">Phone</label>
            <input
              type="text"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              placeholder="+91 ..."
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-navy-800">City / Location</label>
            <input
              type="text"
              value={profileForm.location}
              onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
              placeholder="e.g., Bengaluru, India"
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-navy-800">Personal Bio</label>
          <textarea
            rows={2}
            value={profileForm.bio}
            onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
            className="input-field"
          />
        </div>

        <div className="space-y-2.5 border-t border-lavender-100 pt-4 dark:border-slate-800">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Lock className="h-3.5 w-3.5" /> Security, Notifications & AI Preferences
          </p>
          {(
            [
              { key: "encrypt_sensitive_notes", label: "Encrypt diary entries and personal notes at rest (Fernet AES)" },
              { key: "allow_memory_sharing", label: "Allow generating permission-controlled share links" },
              { key: "enable_on_this_day_notifications", label: "Generate automatic On This Day flashback notifications" },
              { key: "enable_reminder_notifications", label: "Enable Smart Reminder advance notifications" },
              { key: "enable_email_notifications", label: "Enable email notifications for reminders (when SMTP configured)" },
              { key: "auto_ai_enrichment", label: "Auto-run AI image descriptions, OCR, categorization & summarization" },
            ] as const
          ).map(({ key, label }) => (
            <label key={key} className="flex items-center gap-3 text-sm text-navy-800 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                className="h-4 w-4 rounded border-lavender-300"
              />
              {label}
            </label>
          ))}
        </div>

        <button type="submit" className="btn-primary">
          Save Profile & Preferences
        </button>
      </form>

      {/* Two-Factor Authentication + Change Password */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="vault-card space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
              <ShieldCheck className="h-4 w-4 text-lavender-600" /> Two-Factor Authentication (2FA)
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                user?.two_factor_enabled
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {user?.two_factor_enabled ? "Enabled" : "Disabled"}
            </span>
          </div>

          {user?.two_factor_enabled ? (
            <form onSubmit={handleDisable2FA} className="space-y-3">
              <p className="text-xs text-slate-500">
                Your account is protected with TOTP 2FA. Enter your password to disable it.
              </p>
              <input
                type="password"
                required
                value={disablePw}
                onChange={(e) => setDisablePw(e.target.value)}
                placeholder="Confirm current password"
                className="input-field"
              />
              <button type="submit" className="btn-secondary w-full text-rose-600">
                Disable 2FA
              </button>
            </form>
          ) : twoFactorSetup ? (
            <form onSubmit={handleVerify2FA} className="space-y-3">
              <div className="rounded-xl border border-lavender-200 bg-lavender-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800">
                <p className="font-bold text-navy-900">Authenticator Secret Key:</p>
                <code className="mt-1 block break-all font-mono text-[11px] text-lavender-600">
                  {twoFactorSetup.secret}
                </code>
              </div>
              <input
                type="text"
                required
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="Enter 6-digit code to activate"
                className="input-field text-center font-bold tracking-widest"
              />
              <button type="submit" className="btn-primary w-full">
                Verify & Enable 2FA
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-slate-500">
                Add an extra verification step using any TOTP authenticator app (Google Authenticator, Authy, Microsoft Authenticator).
              </p>
              <button type="button" onClick={handleSetup2FA} className="btn-lavender w-full">
                Set Up Two-Factor Authentication
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleChangePassword} className="vault-card space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
            <KeyRound className="h-4 w-4 text-lavender-600" /> Change Password
          </h2>
          <div className="relative">
            <input
              type={showCurrPw ? "text" : "password"}
              required
              value={pwForm.current_password}
              onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
              placeholder="Current password"
              className="input-field pr-10"
            />
            <button
              type="button"
              onClick={() => setShowCurrPw((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800"
            >
              {showCurrPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <div className="relative">
            <input
              type={showNewPw ? "text" : "password"}
              required
              minLength={8}
              value={pwForm.new_password}
              onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
              placeholder="New password (min 8 characters)"
              className="input-field pr-10"
            />
            <button
              type="button"
              onClick={() => setShowNewPw((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800"
            >
              {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <button type="submit" className="btn-secondary w-full">
            Update Password
          </button>
        </form>
      </div>

      {/* Backup & AI Status */}
      <div className="vault-card flex flex-col justify-between space-y-4 p-6 sm:flex-row sm:items-center sm:space-y-0">
        <div>
          <h2 className="text-base font-bold text-navy-900">Vault Backup & Recovery</h2>
          <p className="mt-1 text-xs text-slate-500">
            Export memories, collections, and reminders as JSON or restore from a backup file.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={handleExportBackup} className="btn-primary text-xs">
            <Download className="h-4 w-4" /> Export JSON Backup
          </button>
          <label className="btn-secondary cursor-pointer text-xs">
            <Upload className="h-4 w-4" /> Restore Backup
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => handleRestoreBackup(e.target.files?.[0])}
            />
          </label>
        </div>
      </div>

      {aiStatus && (
        <div className="vault-card p-6">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-navy-900">
            <Cpu className="h-4 w-4 text-lavender-600" /> AI & OCR Engine Status
          </h2>
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-lavender-50 p-3 dark:bg-slate-800">
              <p className="font-bold text-navy-900">Semantic Search</p>
              <p className="mt-1 text-slate-600">{aiStatus.semantic_search.engine}</p>
            </div>
            <div className="rounded-xl bg-lavender-50 p-3 dark:bg-slate-800">
              <p className="font-bold text-navy-900">Vision Captioning</p>
              <p className="mt-1 text-slate-600">{aiStatus.vision.provider}</p>
            </div>
            <div className="rounded-xl bg-lavender-50 p-3 dark:bg-slate-800">
              <p className="font-bold text-navy-900">Summarization</p>
              <p className="mt-1 text-slate-600">{aiStatus.summarization.provider}</p>
            </div>
            <div className="rounded-xl bg-lavender-50 p-3 dark:bg-slate-800">
              <p className="font-bold text-navy-900">OCR & PDF</p>
              <p className="mt-1 text-slate-600">
                PDF: Ready · Tesseract: {aiStatus.ocr.tesseract_available ? "Active" : "Fallback"}
              </p>
            </div>
          </div>
        </div>
      )}

      {user?.role === "ADMIN" && (
        <div className="vault-card p-6">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-navy-900">
            <ShieldCheck className="h-4 w-4 text-amber-500" /> Admin Role-Based Access Control
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-lavender-100 text-slate-500">
                <tr>
                  <th className="py-2">Email</th>
                  <th className="py-2">Username</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lavender-100">
                {adminUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2 font-medium text-navy-900">{u.email}</td>
                    <td className="py-2 text-slate-600">{u.username}</td>
                    <td className="py-2">
                      <span className="rounded bg-lavender-100 px-2 py-0.5 font-bold text-navy-800">{u.role}</span>
                    </td>
                    <td className="py-2 text-slate-600">{u.is_active ? "Active" : "Disabled"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
