import { useEffect, useState } from "react";
import { Bell, CheckCircle2, Plus, Sparkles, Trash2 } from "lucide-react";
import { apiRequest } from "../api/client";

export default function RemindersPage() {
  const [reminders, setReminders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("birthday");
  const [remindDate, setRemindDate] = useState(new Date().toISOString().slice(0, 10));
  const [recurrence, setRecurrence] = useState("yearly");
  const [notifyDaysBefore, setNotifyDaysBefore] = useState(3);
  const [notes, setNotes] = useState("");

  const loadAll = async () => {
    const [rems, notifs] = await Promise.all([
      apiRequest("/reminders/"),
      apiRequest("/notifications/"),
    ]);
    setReminders(rems.results || rems || []);
    setNotifications(notifs.results || notifs || []);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const createReminder = async (e) => {
    e.preventDefault();
    await apiRequest("/reminders/", {
      method: "POST",
      body: {
        title,
        category,
        remind_date: remindDate,
        recurrence,
        notify_days_before: Number(notifyDaysBefore),
        notes,
      },
    });
    setTitle("");
    setNotes("");
    loadAll();
  };

  const toggleComplete = async (rem) => {
    await apiRequest(`/reminders/${rem.id}/`, {
      method: "PATCH",
      body: { is_completed: !rem.is_completed },
    });
    loadAll();
  };

  const deleteReminder = async (id) => {
    await apiRequest(`/reminders/${id}/`, { method: "DELETE" });
    loadAll();
  };

  const markRead = async (id) => {
    await apiRequest(`/notifications/${id}/read/`, { method: "POST" });
    loadAll();
  };

  const markAllRead = async () => {
    await apiRequest("/notifications/mark-all-read/", { method: "POST" });
    loadAll();
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Smart Reminder System */}
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Smart Reminder System</h2>
          <p className="text-xs text-slate-400">
            Schedule recurring alerts for birthdays, anniversaries, reunions, and personal milestones
          </p>
        </div>

        <form onSubmit={createReminder} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Reminder title (e.g., Best Friend's Birthday)"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            >
              <option value="birthday">Birthday</option>
              <option value="anniversary">Anniversary</option>
              <option value="reunion">Reunion</option>
              <option value="event">Important Event</option>
              <option value="occasion">Personal Occasion</option>
            </select>

            <input
              type="date"
              value={remindDate}
              onChange={(e) => setRemindDate(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            />

            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            >
              <option value="yearly">Yearly</option>
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
              <option value="none">One-time</option>
            </select>

            <input
              type="number"
              min="0"
              max="30"
              value={notifyDaysBefore}
              onChange={(e) => setNotifyDaysBefore(e.target.value)}
              title="Advance notification days"
              className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            />
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" /> Schedule Reminder
          </button>
        </form>

        <div className="space-y-2.5">
          {reminders.map((rem) => (
            <div
              key={rem.id}
              className={`flex items-center justify-between rounded-xl border p-3.5 ${
                rem.is_completed
                  ? "border-slate-800/60 bg-slate-900/30 opacity-60"
                  : "border-slate-800 bg-slate-900/75"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                    {rem.category}
                  </span>
                  <span className="text-sm font-semibold text-white">{rem.title}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {rem.remind_date} · {rem.recurrence} · Notify {rem.notify_days_before}d before
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => toggleComplete(rem)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
                >
                  <CheckCircle2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => deleteReminder(rem.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Automatic & Reminder Notifications */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white">Smart Notifications</h2>
            <p className="text-xs text-slate-400">Automatic &ldquo;On This Day&rdquo; flashbacks and advance alerts</p>
          </div>
          {notifications.some((n) => !n.is_read) && (
            <button
              onClick={markAllRead}
              className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Mark all read
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {notifications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.is_read && markRead(n.id)}
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  n.is_read
                    ? "border-slate-800/70 bg-slate-900/40"
                    : "border-indigo-500/40 bg-indigo-950/30"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                    {n.kind === "on_this_day" ? <Sparkles className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
                    {n.title}
                  </span>
                  {!n.is_read && <span className="h-2 w-2 rounded-full bg-indigo-400" />}
                </div>
                <p className="mt-1.5 text-sm text-slate-200">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
