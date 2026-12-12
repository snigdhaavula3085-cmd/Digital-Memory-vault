import {
  BarChart3,
  Bell,
  Calendar,
  CalendarClock,
  ChevronDown,
  Clock,
  FolderHeart,
  Heart,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
  Vault,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useBrowserNotifications } from "../hooks/useBrowserNotifications";
import { useTheme } from "../hooks/useTheme";
import { useToast } from "../hooks/useToast";
import { notificationService } from "../services/notificationService";
import { AppNotification } from "../types";
import { formatRelativeTime } from "../utils/format";

const NAV_GROUPS = [
  {
    heading: "Workspace",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/add-memory", label: "Preserve Memory", icon: Plus },
      { to: "/memories", label: "All Memories", icon: Vault },
      { to: "/ai-search", label: "AI Smart Search", icon: Sparkles },
    ],
  },
  {
    heading: "Remembrance",
    items: [
      { to: "/on-this-day", label: "Memory Rewind", icon: History },
      { to: "/timeline", label: "Timeline", icon: Clock },
      { to: "/calendar", label: "Calendar", icon: Calendar },
      { to: "/collections", label: "Collections", icon: FolderHeart },
      { to: "/favorites", label: "Favorites", icon: Heart },
    ],
  },
  {
    heading: "System",
    items: [
      { to: "/reminders", label: "Smart Reminders", icon: CalendarClock },
      { to: "/analytics", label: "Analytics", icon: BarChart3 },
      { to: "/settings", label: "Profile & Settings", icon: Settings },
    ],
  },
];

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { permission, requestPermission, sendBrowserNotification } = useBrowserNotifications();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [quickQuery, setQuickQuery] = useState("");

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    notificationService
      .list()
      .then((list) => {
        setNotifications(list);
        const firstUnread = list.find((n) => !n.is_read);
        if (firstUnread && permission === "granted") {
          const seenKey = `dmv_notified_${firstUnread.id}`;
          if (!sessionStorage.getItem(seenKey)) {
            sessionStorage.setItem(seenKey, "1");
            sendBrowserNotification(firstUnread.title, firstUnread.message);
          }
        }
      })
      .catch(() => {});
  }, [permission, sendBrowserNotification]);

  const handleMarkRead = async (id: number) => {
    try {
      const updated = await notificationService.markRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      showToast("All notifications marked as read.", "success");
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    showToast("Signed out safely.", "info");
    navigate("/login");
  };

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    navigate(`/ai-search?q=${encodeURIComponent(quickQuery.trim())}`);
    setQuickQuery("");
  };

  const displayName = user?.full_name || (user?.first_name ? `${user.first_name} ${user.last_name || ""}`.trim() : user?.username) || "Vault User";
  const initials = (displayName[0] || "V").toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-slate-200/80 bg-white/95 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#0d121f]">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 py-5">
        <Link to="/dashboard" className="flex items-center gap-3" onClick={() => setSidebarOpen(false)}>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/30">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">Memory Vault</p>
            <p className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">AI Remembrance OS</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3.5 py-2">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
              {group.heading}
            </p>
            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `group flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all ${
                      isActive
                        ? "bg-gradient-to-r from-indigo-50 to-violet-50/80 text-indigo-700 ring-1 ring-indigo-200/80 dark:from-indigo-500/20 dark:to-violet-500/10 dark:text-indigo-200 dark:ring-indigo-500/30"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-100"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-3">
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-colors ${
                            isActive
                              ? "text-indigo-600 dark:text-indigo-400"
                              : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                          }`}
                        />
                        <span>{label}</span>
                      </span>
                      {to === "/reminders" && unreadCount > 0 && (
                        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          {unreadCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Security Card */}
      <div className="p-3.5">
        <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50 to-indigo-50/40 p-3.5 dark:border-white/[0.06] dark:from-white/[0.03] dark:to-indigo-500/5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Vault Encrypted
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {user?.two_factor_enabled ? "2FA & Fernet AES active" : "Enable 2FA in Security Settings"}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">{sidebarContent}</aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 shrink-0">{sidebarContent}</div>
          <div className="flex-1 bg-slate-950/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 px-4 py-3 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#090d16]/80 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <form onSubmit={handleQuickSearch} className="relative hidden max-w-lg flex-1 sm:block">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder='Search memories naturally: "My college farewell photos"...'
                  className="input-field rounded-full bg-slate-100/80 pl-10 pr-14 border-transparent focus:bg-white dark:bg-slate-900/90 dark:border-white/10"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                  AI
                </span>
              </form>
            </div>

            <div className="flex items-center gap-2">
              {permission === "default" && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await requestPermission();
                    showToast(
                      res === "granted" ? "Browser notifications enabled." : "Browser notifications dismissed.",
                      res === "granted" ? "success" : "info"
                    );
                  }}
                  className="btn-lavender hidden rounded-full py-2 text-xs md:inline-flex"
                >
                  Enable Alerts
                </button>
              )}

              <Link to="/add-memory" className="btn-primary rounded-full px-4 py-2 text-xs sm:text-sm">
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Preserve</span>
              </Link>

              {/* Theme Switcher */}
              <button
                type="button"
                onClick={toggleTheme}
                title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Notifications Dropdown */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    setProfileOpen(false);
                  }}
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="vault-card absolute right-0 mt-2.5 w-80 overflow-hidden shadow-soft sm:w-96">
                    <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-white/10">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-white/[0.06]">
                      {notifications.length === 0 ? (
                        <p className="p-6 text-center text-sm text-slate-500">You are all caught up.</p>
                      ) : (
                        notifications.slice(0, 12).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              handleMarkRead(n.id);
                              setNotifOpen(false);
                              if (n.memory) navigate(`/memories/${n.memory}`);
                              else if (n.kind === "reminder") navigate("/reminders");
                            }}
                            className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-white/[0.04] ${
                              n.is_read ? "" : "bg-indigo-50/50 dark:bg-indigo-500/10"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-white">{n.title}</span>
                              <span className="text-[11px] text-slate-400">{formatRelativeTime(n.created_at)}</span>
                            </div>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Menu Dropdown */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((o) => !o);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 transition hover:bg-slate-50 dark:border-white/10 dark:bg-slate-900 dark:hover:bg-slate-800"
                >
                  {user?.avatar_url ? (
                    <img src={user.avatar_url} alt={displayName} className="h-7 w-7 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-bold text-white">
                      {initials}
                    </div>
                  )}
                  <span className="hidden max-w-[110px] truncate text-xs font-semibold text-slate-700 dark:text-slate-200 md:inline">
                    {displayName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>

                {profileOpen && (
                  <div className="vault-card absolute right-0 mt-2.5 w-60 overflow-hidden p-1.5 shadow-soft">
                    <div className="border-b border-slate-100 px-3 py-2.5 dark:border-white/[0.06]">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{displayName}</p>
                      <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                    </div>
                    <div className="py-1">
                      <Link
                        to="/settings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                      >
                        <UserIcon className="h-4 w-4 text-indigo-500" />
                        Profile & Security
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          toggleTheme();
                          setProfileOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                      >
                        {theme === "dark" ? (
                          <Sun className="h-4 w-4 text-amber-400" />
                        ) : (
                          <Moon className="h-4 w-4 text-indigo-500" />
                        )}
                        {theme === "dark" ? "Light Mode" : "Dark Mode"}
                      </button>
                    </div>
                    <div className="border-t border-slate-100 pt-1 dark:border-white/[0.06]">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
