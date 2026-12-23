import type { ReactNode } from "react";

type EmptyCardProps = { icon: ReactNode; title: string; hint: string; action?: ReactNode };

export default function EmptyCard({ icon, title, hint, action }: EmptyCardProps) {
  return (
    <div className="flex flex-col items-center rounded-3xl bg-white p-12 text-center shadow-sm">
      <span className="text-slate-300">{icon}</span>
      <p className="mt-3 text-sm font-medium text-slate-900">{title}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}