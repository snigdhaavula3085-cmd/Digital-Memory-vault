import { useEffect, useState } from "react";
import { Download, Lock, ShieldCheck, Upload } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function SettingsPage() {
  const { user, refreshProfile } = useAuth();
  const [prefs, setPrefs] = useState({
    encrypt_sensitive_notes: true,
    allow_memory_sharing: true,
    enable_on_this_day_notifications: true,
    enable_reminder_notifications: true,
    auto_ai_enrichment: true,
  });
  const [statusMsg, setStatusMsg] = useState("");
  const [adminUsers, setAdminUsers] = useState([]);

  useEffect(() => {
    if (user) {
      setPrefs({
        encrypt_sensitive_notes: user.encrypt_sensitive_notes,
        allow_memory_sharing: user.allow_memory_sharing,
        enable_on_this_day_notifications: user.enable_on_this_day_notifications,
        enable_reminder_notifications: user.enable_reminder_notifications,
        auto_ai_enrichment: user.auto_ai_enrichment,
      });
      if (user.role === "ADMIN") {
        apiRequest("/auth/admin/users/")
          .then((res) => setAdminUsers(res.results || res || []))
          .catch(() => {});
      }
    }
  }, [user]);

  const savePreferences = async (e) => {
    e.preventDefault();
    await apiRequest("/auth/profile/", { method: "PATCH", body: prefs });
    await refreshProfile();
    setStatusMsg("Privacy & AI preferences updated.");
  };

  const exportBackup = async () => {
    const data = await apiRequest("/backup/export/");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `digital-memory-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Vault backup downloaded.");
  };

  const restoreBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await apiRequest("/backup/restore/", { method: "POST", body: parsed });
      setStatusMsg(
        `Restored ${res.restored.memories} memories, ${res.restored.collections} collections, and ${res.restored.reminders} reminders.`
      );
    } catch (err) {
      setStatusMsg(err.message || "Failed to restore backup file.");
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Privacy, Security & Backup</h2>
        <p className="text-sm text-slate-400">Control vault encryption, sharing permissions, AI enrichment, and recovery</p>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {statusMsg}
        </div>
      )}

      {/* Privacy Settings */}
      <form onSubmit={savePreferences} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-6">
        <h3 className="flex items-center gap-2 text-base font-semibold text-white">
          <Lock className="h-4 w-4 text-emerald-400" /> Privacy & AI Controls
        </h3>

        {[
          { key: "encrypt_sensitive_notes", label: "Encrypt diary entries and personal notes at rest (Fernet AES)" },
          { key: "allow_memory_sharing", label: "Allow generating permission-controlled share links" },
          { key: "enable_on_this_day_notifications", label: "Generate automatic Memory Rewind — On This Day alerts" },
          { key: "enable_reminder_notifications", label: "Enable Smart Reminder advance notifications" },
          { key: "auto_ai_enrichment", label: "Auto-generate AI image descriptions, OCR extraction & NLP summaries" },
        ].map(({ key, label }) => (
          <label key={key} className="flex items-center gap-3 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs[key]}
              onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-indigo-600"
            />
            {label}
          </label>
        ))}

        <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
          Save Preferences
        </button>
      </form>

      {/* Backup & Recovery */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 space-y-4">
        <h3 className="text-base font-semibold text-white">Backup & Recovery</h3>
        <p className="text-xs text-slate-400">
          Export a decrypted JSON archive of your collections, memories, and reminders, or restore from a previous backup.
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={exportBackup}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
          >
            <Download className="h-4 w-4 text-indigo-400" />
            Export Vault Backup (JSON)
          </button>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800">
            <Upload className="h-4 w-4 text-emerald-400" />
            Restore From Backup
            <input type="file" accept=".json" onChange={restoreBackup} className="hidden" />
          </label>
        </div>
      </div>

      {/* RBAC Admin Panel */}
      {user?.role === "ADMIN" && (
        <div className="rounded-2xl border border-amber-500/30 bg-slate-900/75 p-6 space-y-3">
          <h3 className="flex items-center gap-2 text-base font-semibold text-amber-300">
            <ShieldCheck className="h-4 w-4" /> Role-Based Access Control (Admin View)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2">Email</th>
                  <th className="py-2">Username</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {adminUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2">{u.email}</td>
                    <td className="py-2">{u.username}</td>
                    <td className="py-2">
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px]">{u.role}</span>
                    </td>
                    <td className="py-2">{u.is_active ? "Active" : "Disabled"}</td>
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
