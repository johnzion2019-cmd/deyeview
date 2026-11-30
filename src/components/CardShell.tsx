import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function CardShell({
  title,
  aside,
  children,
  className,
}: {
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-3xl border border-white/10 bg-[#121a2b]/90 p-4 shadow-[0_16px_40px_rgba(0,0,0,0.25)]", className)}>
      {title ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">{title}</h2>
          {aside ? <span className="text-xs text-muted">{aside}</span> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
