import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  CalendarClock,
  FolderHeart,
  History,
  LayoutDashboard,
  Library,
  LogOut,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../api/client";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/vault", label: "Memory Vault", icon: Library },
  { to: "/rewind", label: "Memory Rewind", icon: History },
  { to: "/timeline", label: "Timeline & Calendar", icon: CalendarClock },
  { to: "/collections", label: "Collections", icon: FolderHeart },
  { to: "/reminders", label: "Smart Reminders", icon: Bell },
  { to: "/settings", label: "Privacy & Backup", icon: Settings },
];

export default function Layout({ onOpenUpload }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    apiRequest("/notifications/")
      .then((res) => {
        const list = res.results || res || [];
        setUnreadCount(list.filter((n) => !n.is_read).length);
      })
      .catch(() => {});
  }, []);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    if (quickQuery.trim()) {
      navigate(`/vault?semantic=${encodeURIComponent(quickQuery.trim())}`);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-slate-800/80 bg-slate-900/60 p-4 lg:flex">
        <div className="mb-6 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/20">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white">Digital Memory Vault</h1>
            <p className="text-[11px] text-slate-400">AI Remembrance System</p>
          </div>
        </div>

        <button
          onClick={onOpenUpload}
          className="mb-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Preserve Memory
        </button>

        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/30"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4" />
                {label}
              </span>
              {to === "/reminders" && unreadCount > 0 && (
                <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">
                {user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username}
              </p>
              <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
            </div>
            {user?.role === "ADMIN" && (
              <span title="Admin Role" className="rounded-md bg-amber-500/15 p-1 text-amber-300">
                <ShieldCheck className="h-4 w-4" />
              </span>
            )}
          </div>
          <button
            onClick={logout}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-800 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-800/80 bg-slate-950/85 px-4 py-3 backdrop-blur-md lg:px-8">
          <form onSubmit={handleQuickSearch} className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder='AI Semantic Search: "My college farewell photos" or "Trip with friends in December"...'
              className="w-full rounded-xl border border-slate-800 bg-slate-900/90 py-2 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </form>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenUpload}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> New
            </button>
            <NavLink
              to="/reminders"
              className="relative rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:text-white"
              title="Notifications & Reminders"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          </div>
        </header>

        {/* Mobile Nav */}
        <div className="flex gap-2 overflow-x-auto border-b border-slate-800/70 bg-slate-900/40 px-4 py-2 lg:hidden">
          {NAV_ITEMS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium ${
                  isActive ? "bg-indigo-600 text-white" : "bg-slate-800/70 text-slate-300"
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </div>

        <main className="flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
