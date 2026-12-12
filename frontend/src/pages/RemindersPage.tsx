import { Bell, CalendarClock, CheckCircle2, Clock, Edit3, Plus, Sparkles, Trash2, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { EmptyState } from "../components/common/EmptyState";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { useBrowserNotifications } from "../hooks/useBrowserNotifications";
import { useToast } from "../hooks/useToast";
import { extractErrorMessage } from "../services/api";
import { notificationService } from "../services/notificationService";
import { reminderService } from "../services/reminderService";
import { AppNotification, Reminder, ReminderCategory, ReminderRecurrence } from "../types";
import { formatDate, formatRelativeTime } from "../utils/format";

export function RemindersPage() {
  const { showToast } = useToast();
  const { permission, requestPermission, sendBrowserNotification } = useBrowserNotifications();

  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Reminder | null>(null);
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "completed">("all");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ReminderCategory>("birthday");
  const [remindDate, setRemindDate] = useState(new Date().toISOString().slice(0, 10));
  const [remindTime, setRemindTime] = useState("09:00");
  const [recurrence, setRecurrence] = useState<ReminderRecurrence>("yearly");
  const [notifyDaysBefore, setNotifyDaysBefore] = useState(3);
  const [sendEmail, setSendEmail] = useState(false);
  const [notes, setNotes] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rems, notifs] = await Promise.all([
        reminderService.list(
          filterStatus === "all" ? undefined : { completed: filterStatus === "completed" ? "true" : "false" }
        ),
        notificationService.list(),
      ]);
      setReminders(rems);
      setNotifications(notifs);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load reminders."), "error");
    } finally {
      setLoading(false);
    }
  }, [filterStatus, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setCategory("birthday");
    setRemindDate(new Date().toISOString().slice(0, 10));
    setRemindTime("09:00");
    setRecurrence("yearly");
    setNotifyDaysBefore(3);
    setSendEmail(false);
    setNotes("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const payload = {
        title: title.trim(),
        category,
        remind_date: remindDate,
        remind_time: remindTime ? `${remindTime}:00` : null,
        recurrence,
        notify_days_before: Number(notifyDaysBefore),
        send_email: sendEmail,
        notes: notes.trim(),
      };
      if (editingId) {
        await reminderService.update(editingId, payload);
        showToast("Reminder updated.", "success");
      } else {
        await reminderService.create(payload);
        showToast("Reminder scheduled!", "success");
      }
      resetForm();
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not save reminder."), "error");
    }
  };

  const handleEdit = (rem: Reminder) => {
    setEditingId(rem.id);
    setTitle(rem.title);
    setCategory(rem.category);
    setRemindDate(rem.remind_date);
    setRemindTime(rem.remind_time ? rem.remind_time.slice(0, 5) : "");
    setRecurrence(rem.recurrence);
    setNotifyDaysBefore(rem.notify_days_before);
    setSendEmail(rem.send_email);
    setNotes(rem.notes);
  };

  const handlePostpone = async (rem: Reminder, days: number) => {
    try {
      const updated = await reminderService.postpone(rem.id, { days });
      showToast(`Postponed "${rem.title}" to ${formatDate(updated.remind_date)}.`, "info");
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not postpone reminder."), "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Smart Reminder System</h1>
          <p className="mt-1 text-sm text-slate-500">
            Schedule birthdays, anniversaries, and personal events with daily, weekly, monthly, or yearly recurrence.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {permission === "granted" ? (
            <button
              type="button"
              onClick={() =>
                sendBrowserNotification("Digital Memory Vault", "Browser reminder notifications are active!")
              }
              className="btn-lavender text-xs"
            >
              <Bell className="h-4 w-4" /> Test Browser Alert
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                const res = await requestPermission();
                showToast(
                  res === "granted" ? "Browser notifications enabled." : "Permission not granted.",
                  res === "granted" ? "success" : "info"
                );
              }}
              className="btn-secondary text-xs"
            >
              <Bell className="h-4 w-4" /> Enable Browser Notifications
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Form + Reminders List */}
        <div className="space-y-5">
          <form onSubmit={handleSubmit} className="vault-card space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-navy-900">
                {editingId ? "Edit Reminder" : "Create Smart Reminder"}
              </h2>
              {editingId && (
                <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500 hover:underline">
                  <X className="inline h-3.5 w-3.5" /> Cancel
                </button>
              )}
            </div>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Mom's Birthday or College Friends Reunion"
              className="input-field"
            />

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ReminderCategory)}
                  className="input-field py-2 text-xs"
                >
                  <option value="birthday">Birthdays</option>
                  <option value="anniversary">Anniversaries</option>
                  <option value="family">Family Occasions</option>
                  <option value="friends">Friends&apos; Special Days</option>
                  <option value="college">College Events</option>
                  <option value="milestone">Personal Milestones</option>
                  <option value="event">Personal Event</option>
                  <option value="reunion">Reunion</option>
                  <option value="custom">Custom Occasion</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Date</label>
                <input
                  type="date"
                  value={remindDate}
                  onChange={(e) => setRemindDate(e.target.value)}
                  className="input-field py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Time</label>
                <input
                  type="time"
                  value={remindTime}
                  onChange={(e) => setRemindTime(e.target.value)}
                  className="input-field py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Recurrence</label>
                <select
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as ReminderRecurrence)}
                  className="input-field py-2 text-xs"
                >
                  <option value="yearly">Yearly</option>
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                  <option value="daily">Daily</option>
                  <option value="none">One-time</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-center">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Advance Notice (Days Before)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={notifyDaysBefore}
                  onChange={(e) => setNotifyDaysBefore(Number(e.target.value))}
                  className="input-field py-2 text-xs"
                />
              </div>
              <label className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-navy-800">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="rounded border-lavender-300"
                />
                Send email alert (when SMTP configured)
              </label>
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes or gift ideas..."
              className="input-field"
            />

            <button type="submit" className="btn-primary w-full">
              <Plus className="h-4 w-4" />
              {editingId ? "Update Reminder" : "Schedule Reminder"}
            </button>
          </form>

          <div className="flex gap-2">
            {(["all", "pending", "completed"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterStatus(tab)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize ${
                  filterStatus === tab ? "bg-navy-900 text-white" : "bg-white text-navy-800 border border-lavender-200"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {loading ? (
            <LoadingSpinner label="Loading reminders..." />
          ) : reminders.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No reminders scheduled"
              description="Add a birthday, anniversary, or recurring personal reminder above."
            />
          ) : (
            <div className="space-y-3">
              {reminders.map((rem) => (
                <div
                  key={rem.id}
                  className={`vault-card p-4 transition ${rem.is_completed ? "opacity-60" : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-navy-800">
                          {rem.category}
                        </span>
                        <span className="rounded-full bg-navy-900/10 px-2 py-0.5 text-[11px] font-semibold text-navy-800 dark:bg-white/10 dark:text-lavender-200">
                          {rem.recurrence}
                        </span>
                        <h3 className={`text-sm font-bold text-navy-900 ${rem.is_completed ? "line-through" : ""}`}>
                          {rem.title}
                        </h3>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">
                        Next: <span className="font-semibold text-navy-800">{formatDate(rem.next_occurrence_date)}</span>
                        {rem.remind_time ? ` at ${rem.remind_time.slice(0, 5)}` : ""} ·{" "}
                        {rem.days_until === 0 ? "Today" : rem.days_until === 1 ? "Tomorrow" : `In ${rem.days_until} days`}
                      </p>
                      {rem.notes && <p className="mt-1 text-xs text-slate-600">{rem.notes}</p>}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await reminderService.toggleComplete(rem.id);
                          loadAll();
                        }}
                        title={rem.is_completed ? "Mark pending" : "Mark completed"}
                        className={`rounded-lg p-1.5 ${
                          rem.is_completed ? "bg-emerald-50 text-emerald-600" : "text-slate-400 hover:bg-lavender-50 hover:text-emerald-600"
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEdit(rem)}
                        title="Edit"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-lavender-50 hover:text-navy-800"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(rem)}
                        title="Delete"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {!rem.is_completed && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-lavender-100 pt-2.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                        <Clock className="h-3 w-3" /> Postpone:
                      </span>
                      {[1, 3, 7].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => handlePostpone(rem, d)}
                          className="rounded-lg bg-lavender-50 px-2.5 py-1 font-semibold text-navy-800 hover:bg-lavender-100"
                        >
                          +{d} day{d > 1 ? "s" : ""}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notifications Feed */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-navy-900">In-App Notifications</h2>
              <p className="text-xs text-slate-500">Automatic On This Day flashbacks & upcoming reminder alerts</p>
            </div>
            {notifications.some((n) => !n.is_read) && (
              <button
                type="button"
                onClick={async () => {
                  await notificationService.markAllRead();
                  loadAll();
                }}
                className="btn-secondary text-xs"
              >
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications yet"
              description="Notifications appear automatically when reminders approach or On This Day flashbacks match."
            />
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={async () => {
                    if (!n.is_read) {
                      await notificationService.markRead(n.id);
                      loadAll();
                    }
                  }}
                  className={`vault-card block w-full p-4 text-left transition ${
                    n.is_read ? "opacity-75" : "border-lavender-400 bg-lavender-50/70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
                      {n.kind === "on_this_day" ? (
                        <Sparkles className="h-3.5 w-3.5 text-lavender-600" />
                      ) : (
                        <Bell className="h-3.5 w-3.5 text-lavender-600" />
                      )}
                      {n.title}
                    </span>
                    <span className="text-[11px] text-slate-400">{formatRelativeTime(n.created_at)}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{n.message}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title="Delete Reminder?"
        message={`Are you sure you want to delete "${confirmDelete?.title}"?`}
        confirmLabel="Delete Reminder"
        onConfirm={async () => {
          if (!confirmDelete) return;
          await reminderService.remove(confirmDelete.id);
          setConfirmDelete(null);
          showToast("Reminder deleted.", "info");
          loadAll();
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
