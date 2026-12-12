import {
  ArrowRight,
  BarChart3,
  Bell,
  CalendarClock,
  FileText,
  History,
  Lock,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";

const FEATURES = [
  {
    icon: History,
    title: "Memory Rewind – On This Day",
    description:
      "Automatically surface real photos and notes from 1, 3, or 5 years ago based on original EXIF capture dates.",
    accent: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  },
  {
    icon: Sparkles,
    title: "AI Smart Search & Vision",
    description:
      "Search naturally like 'Find my college farewell photos' with Sentence Transformers, OCR text extraction, and image captions.",
    accent: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
  },
  {
    icon: Lock,
    title: "2FA & Encrypted Vault",
    description:
      "TOTP Two-Factor Authentication, Fernet-encrypted diary entries, JWT isolation, and passcode-protected share links.",
    accent: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    icon: CalendarClock,
    title: "Smart Reminders & Calendar",
    description:
      "Never miss birthdays, anniversaries, or reunions with daily/weekly/monthly/yearly recurrence and advance alerts.",
    accent: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    icon: FileText,
    title: "OCR & Diary Summarization",
    description:
      "Extract searchable text from scanned documents and PDFs with Tesseract OCR and summarize long journal reflections.",
    accent: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
  },
  {
    icon: BarChart3,
    title: "Real-Time Vault Analytics",
    description:
      "Track storage usage, media breakdown, monthly uploads, yearly activity, and mood insights via Recharts.",
    accent: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#090d16]/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                Digital Memory Vault
              </span>
              <span className="hidden text-[11px] font-medium text-indigo-600 dark:text-indigo-400 sm:block">
                AI-Powered Personal Remembrance System
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300"
            >
              {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Link to="/dashboard" className="btn-primary rounded-full px-5">
                Open My Vault <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary rounded-full px-5">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary rounded-full px-5">
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden py-20 sm:py-28">
        <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-96 w-[720px] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-500/20 via-violet-500/20 to-fuchsia-500/15 blur-3xl" />
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/90 px-4 py-1.5 text-xs font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              AI Semantic Search · EXIF Memory Rewind · 2FA & Encrypted Diaries
            </span>
            <h1 className="mt-6 font-serif text-4xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-6xl">
              Your life’s memories, organized, understood, and remembered.
            </h1>
            <p className="mt-6 text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              Store photographs, videos, voice recordings, PDFs, and private diary entries in a modern personal vault
              with AI image descriptions, Tesseract OCR, On This Day flashbacks, and smart reminders.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <Link to={user ? "/dashboard" : "/register"} className="btn-primary rounded-full px-7 py-3.5 text-sm">
                {user ? "Go to Dashboard" : "Create Free Vault"} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="btn-secondary rounded-full px-7 py-3.5 text-sm">
                Sign In to Existing Vault
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            Everything Included
          </span>
          <h2 className="mt-2 font-serif text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
            Built for privacy, nostalgia, and effortless discovery
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description, accent }) => (
            <div key={title} className="vault-card-hover p-6">
              <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${accent}`}>
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white/70 py-8 backdrop-blur-md dark:border-white/[0.06] dark:bg-slate-950/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-sm text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
            <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Digital Memory Vault
          </div>
          <p>Private by default · React + TypeScript + Django REST + PostgreSQL + AI</p>
        </div>
      </footer>
    </div>
  );
}
