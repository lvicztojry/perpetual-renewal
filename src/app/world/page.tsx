import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOptionalSession } from "@/lib/auth/session";
import { WorldWorkspace } from "@/components/world/world-workspace";

export const metadata: Metadata = { title: "终焉之地 · 生生不息" };
export default async function WorldPage() {
  const session = await getOptionalSession();
  if (!session) redirect("/login");
  return <WorldWorkspace userId={session.userId} />;
}
