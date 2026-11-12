"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { markReadAction } from "@/app/(game)/actions/social";
import { useGameEvents } from "@/lib/useGameEvents";

export function InboxLive({ kind }: { kind: "messages" | "notifications" }) {
  const router = useRouter();
  const sync = () => void markReadAction(kind).then(() => router.refresh());

  useEffect(() => {
    void markReadAction(kind).then(() => router.refresh());
  }, [kind, router]);

  useGameEvents({ [kind === "messages" ? "message" : "notification"]: sync });
  return null;
}
