import type { EvidenceRequest } from "./service";
import type { SceneView } from "@/lib/scenes/types";

export const isSceneEvidence = (kind: string) => ["scene-created", "scene-turn", "scene-memory"].includes(kind);

const after = (value: string | null | undefined, baseline: string) =>
  Boolean(value && Number.isFinite(Date.parse(value)) && Date.parse(value) > Date.parse(baseline));

/** Owned, read-only repository lookup. Lazy import keeps legacy journeys independent. */
export async function checkSceneEvidence(request: EvidenceRequest): Promise<boolean> {
  if (!request.sceneId || !request.resourceId) return false;
  const { readSceneForJourney } = await import("@/lib/scenes/service");
  const scene: SceneView | null = await readSceneForJourney(request.userId, request.sceneId);
  if (!scene || scene.id !== request.sceneId) return false;
  if (request.kind === "scene-created") {
    return request.resourceId === scene.id && after(scene.createdAt, request.stepStartedAt);
  }
  if (request.kind === "scene-turn") {
    return scene.turns.some(turn => turn.id === request.resourceId
      && turn.pendingCompanionIds.length === 0 && turn.replies.length > 0
      && after(turn.createdAt, request.stepStartedAt));
  }
  if (request.kind === "scene-memory") {
    // A dedicated save timestamp is essential: pausing also changes updatedAt.
    const rememberedAt = (scene as typeof scene & { memoryRememberedAt?: string | null }).memoryRememberedAt;
    return request.resourceId === scene.id && scene.memorySavedThroughTurn > 0
      && after(rememberedAt, request.stepStartedAt);
  }
  return false;
}
