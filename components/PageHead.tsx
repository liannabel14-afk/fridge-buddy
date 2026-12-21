"use client";

import { useRouter } from "next/navigation";
import { Icon } from "./Icon";

export function PageHead({ title, backTo = "/" }: { title: string; backTo?: string }) {
  const router = useRouter();
  return (
    <header className="pagehead">
      <button className="back" aria-label="返回" onClick={() => router.push(backTo)}>
        <Icon name="back" />
      </button>
      <h1 className="h-fridge">{title}</h1>
    </header>
  );
}
