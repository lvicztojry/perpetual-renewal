import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOptionalSession } from "@/lib/auth/session";
import { SceneWorkspace } from "@/components/scene-workspace";

export const metadata: Metadata = { title: "场景 · 生生不息" };
export default async function ScenesPage() {
  const session = await getOptionalSession();
  if (!session) redirect("/login");
  return <SceneWorkspace userId={session.userId} />;
}
