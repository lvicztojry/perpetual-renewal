import { privateJson } from "@/lib/http/private-response";
import { SceneService } from "@/lib/scenes/service";
import { readSceneBody } from "@/lib/scenes/validation";
import { sceneFailure, sceneSession } from "./http";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try { const { userId } = await sceneSession(request); return privateJson({ scenes:await new SceneService().list(userId) }); } catch(e) { return sceneFailure(e); }
}
export async function POST(request: Request) {
  try { const { userId } = await sceneSession(request,true); return privateJson(await new SceneService().create(userId,await readSceneBody(request))); } catch(e) { return sceneFailure(e); }
}
