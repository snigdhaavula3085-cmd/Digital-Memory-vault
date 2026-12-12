import { ArrowUpRight, LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  gradientClass = "from-indigo-500/10 via-violet-500/5 to-transparent",
  iconBgClass = "bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30",
  to,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accentClass?: string;
  gradientClass?: string;
  iconBgClass?: string;
  to?: string;
}) {
  const content = (
    <div className="vault-card-hover relative overflow-hidden p-5 group">
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${gradientClass}`} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
            {to && (
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 opacity-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
            )}
          </div>
          <p className="mt-2.5 text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
            {value}
          </p>
          {sublabel && <p className="mt-1.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">{sublabel}</p>}
        </div>
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${iconBgClass}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );

  return to ? <Link to={to}>{content}</Link> : content;
}
