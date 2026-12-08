export type SceneDefinition = {
  name: string;
  description: string;
  location: string;
  timeOfDay: string;
  weather: string;
  intention: string;
  objects: { id: string; name: string; state: string }[];
};
export type SceneReply = { companionId: string; name: string; content: string };
export type SceneTurn = {
  id: string;
  clientTurnId: string;
  kind: "speak" | "act" | "observe";
  content: string;
  narration: string;
  replies: SceneReply[];
  pendingCompanionIds: string[];
  createdAt: string;
};
export type SceneView = {
  id: string;
  definition: SceneDefinition;
  companionIds: string[];
  companions: { id: string; name: string }[];
  revision: number;
  status: "active" | "paused" | "ended";
  turns: SceneTurn[];
  memorySavedThroughTurn: number;
  memoryRememberedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};
