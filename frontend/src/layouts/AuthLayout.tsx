import { Lock, ShieldCheck, Sparkles } from "lucide-react";
import { ReactNode } from "react";
import { Link } from "react-router-dom";

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-[#090d16]">
      {/* Left Brand Showcase */}
      <div className="relative hidden w-5/12 flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-700 to-slate-950 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-fuchsia-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-md ring-1 ring-white/25">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">Digital Memory Vault</span>
          </Link>
          <h1 className="mt-14 font-serif text-4xl font-bold leading-tight text-white">
            Preserve every milestone with AI-powered clarity.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-indigo-100/90">
            Organize photos, videos, voice memos, documents, and encrypted personal diaries in one private, searchable vault.
          </p>
        </div>

        <div className="relative space-y-4 rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Sparkles className="h-4 w-4 text-indigo-200" />
            </div>
            <div>
              <p className="text-sm font-bold">Semantic AI Search & Rewind</p>
              <p className="text-xs text-indigo-100/80">
                Search naturally like “Find my college farewell photos” and relive On This Day flashbacks.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Lock className="h-4 w-4 text-indigo-200" />
            </div>
            <div>
              <p className="text-sm font-bold">Two-Factor & Fernet Encryption</p>
              <p className="text-xs text-indigo-100/80">
                Optional TOTP 2FA, encrypted diaries, strict JWT isolation, and passcode-protected share links.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-6 lg:hidden">
            <Link to="/" className="inline-flex items-center gap-2.5 text-slate-900 dark:text-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold">Digital Memory Vault</span>
            </Link>
          </div>
          <div className="vault-card p-8 shadow-soft">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">{title}</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
