import type { JourneyEvidence } from "@/lib/journey/events";
import type { EvidenceKind } from "@/lib/journey/courses/types";
import type { SceneView } from "@/lib/scenes/types";
import type { TargetState } from "./use-target";

// These controls replace one another after an explicit user action. Keep the
// explanation attached to the resulting control, without advancing the course or
// treating an unrelated missing/ambiguous target as completed.
const replacementAnchors: Record<string, string> = {
  "scenes-create": "scene-template",
  "scenes-preview": "scene-confirm-create",
  "scenes-confirm": "scene-preview",
  "scenes-pause": "scene-resume",
  "scenes-resume": "scene-pause",
  "scenes-review": "scene-remember"
};

export function sceneGuideTarget(stepId: string, target: TargetState, host?: HTMLElement | null): TargetState {
  const anchor = replacementAnchors[stepId];
  if (!anchor || typeof document === "undefined" || target.status === "ambiguous") return target;
  if (target.element?.isConnected && target.status === "found" && (!host || host.contains(target.element))) return target;
  const scope = host ?? document.querySelector('[data-guide="scene-workspace"]');
  if (!scope) return target;
  const matches = Array.from(scope.querySelectorAll<HTMLElement>(`[data-guide="${anchor}"]`))
    .filter(node => !node.closest("[data-guide-card]") && node.getClientRects().length
      && getComputedStyle(node).visibility !== "hidden");
  if (matches.length !== 1) return target;
  const element = matches[0];
  const { x, y, width, height } = element.getBoundingClientRect();
  return { element, rect: { x, y, width, height }, status: "found",
    input: { required: false, satisfied: true, composing: false } };
}

export const sceneCoursePath = (sceneId?: string): "/scenes" | `/scenes/${string}` => sceneId ? `/scenes/${encodeURIComponent(sceneId)}` : "/scenes";

/** Recover a success receipt after navigation/reload. This only reads; the journey
 * endpoint independently verifies ownership, completion and the run timestamp. */
export async function readSceneCourseEvidence(kind: EvidenceKind, sceneId: string, userId: string, startedAt: string): Promise<JourneyEvidence | undefined> {
  if (kind === "scene-created" || kind === "scene-memory") return { kind, sceneId, userId, resourceId: sceneId };
  if (kind !== "scene-turn") return undefined;
  const response = await fetch(`/api/scenes/${encodeURIComponent(sceneId)}`, { cache: "no-store" });
  if (!response.ok) return undefined;
  const { scene } = await response.json() as { scene: SceneView };
  if (scene?.id !== sceneId) return undefined;
  const turn = scene.turns.filter(item => item.pendingCompanionIds.length === 0 && item.replies.length > 0
    && Date.parse(item.createdAt) > Date.parse(startedAt)).at(-1);
  return turn ? { kind, sceneId, userId, resourceId: turn.id } : undefined;
}
