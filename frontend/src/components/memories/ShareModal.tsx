import { Copy, Link2, Lock, Trash2, X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { useToast } from "../../hooks/useToast";
import { extractErrorMessage } from "../../services/api";
import { memoryService } from "../../services/memoryService";
import { Memory, ShareLink } from "../../types";
import { formatDate } from "../../utils/format";

export function ShareModal({ memory, onClose }: { memory: Memory | null; onClose: () => void }) {
  const { showToast } = useToast();
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [permission, setPermission] = useState<"view" | "download">("view");
  const [passcode, setPasscode] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!memory) return;
    memoryService
      .listShareLinks(memory.id)
      .then(setLinks)
      .catch(() => setLinks([]));
  }, [memory]);

  if (!memory) return null;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await memoryService.createShareLink(memory.id, {
        permission,
        passcode: passcode.trim() || undefined,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      });
      setLinks((prev) => [created, ...prev]);
      setPasscode("");
      setExpiresAt("");
      showToast("Secure share link created.", "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to create share link."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (linkId: number) => {
    try {
      await memoryService.revokeShareLink(linkId);
      setLinks((prev) => prev.filter((l) => l.id !== linkId));
      showToast("Share link revoked.", "info");
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to revoke link."), "error");
    }
  };

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/shared/${token}`;
    navigator.clipboard.writeText(url);
    showToast("Share URL copied to clipboard.", "success");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <div className="vault-card w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between border-b border-indigo-500/20 bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Link2 className="h-5 w-5 text-indigo-100" />
            <div>
              <h3 className="text-base font-bold">Secure Memory Sharing</h3>
              <p className="text-xs text-indigo-100 line-clamp-1">{memory.title}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <form onSubmit={handleCreate} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-navy-800">Permission</label>
                <select
                  value={permission}
                  onChange={(e) => setPermission(e.target.value as "view" | "download")}
                  className="input-field"
                >
                  <option value="view">View Only</option>
                  <option value="download">View & Download</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-navy-800">Passcode (Optional)</label>
                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Optional PIN"
                  className="input-field"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-800">Expiration (Optional)</label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="input-field"
              />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? "Generating..." : "Generate Share Link"}
            </button>
          </form>

          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Active Share Links</h4>
            {links.length === 0 ? (
              <p className="text-sm text-slate-500">No active share links for this memory yet.</p>
            ) : (
              <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                {links.map((link) => (
                  <div
                    key={link.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-navy-900">
                        <span className="rounded bg-lavender-100 px-2 py-0.5 uppercase text-navy-800">
                          {link.permission}
                        </span>
                        {link.has_passcode && (
                          <span className="inline-flex items-center gap-1 text-lavender-600">
                            <Lock className="h-3 w-3" /> Protected
                          </span>
                        )}
                        <span className="text-slate-400">{link.view_count} views</span>
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {link.expires_at ? `Expires ${formatDate(link.expires_at)}` : "No expiration"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => copyLink(link.token)}
                        className="rounded-lg p-2 text-navy-700 hover:bg-lavender-50"
                        title="Copy link"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRevoke(link.id)}
                        className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                        title="Revoke link"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
