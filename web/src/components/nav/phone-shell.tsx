import type { ReactNode } from "react";
import { BottomNav } from "@/components/nav/bottom-nav";
import { cn } from "@/lib/utils";

export function PhoneShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main
      className={cn(
        "relative mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-studio shadow-[0_0_0_1px_rgba(255,255,255,0.06)]",
        className,
      )}
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      <BottomNav />
    </main>
  );
}
