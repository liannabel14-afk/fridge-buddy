"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useStore } from "@/lib/store";

/** 必须登录才能使用：没登录就去登录页 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { ready, user } = useStore();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);
  if (!ready || !user) return <div className="app" aria-busy="true" />;
  return <>{children}</>;
}
