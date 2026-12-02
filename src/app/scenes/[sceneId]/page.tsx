import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOptionalSession } from "@/lib/auth/session";
import { SceneWorkspace } from "@/components/scene-workspace";

export const metadata: Metadata = { title: "相处 · 生生不息" };
export default async function ScenePage({ params }: { params: Promise<{ sceneId: string }> }) {
  const session = await getOptionalSession();
  if (!session) redirect("/login");
  const { sceneId } = await params;
  return <SceneWorkspace sceneId={sceneId} userId={session.userId} />;
}
