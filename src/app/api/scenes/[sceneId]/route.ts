import { privateJson } from "@/lib/http/private-response";
import { SceneService } from "@/lib/scenes/service";
import { readSceneBody } from "@/lib/scenes/validation";
import { sceneFailure, sceneSession } from "../http";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
type Context = { params:Promise<{ sceneId:string }> };
export async function GET(request: Request, context: Context) {
  try { const { userId } = await sceneSession(request); return privateJson({ scene:await new SceneService().get(userId,(await context.params).sceneId) }); } catch(e) { return sceneFailure(e); }
}
export async function POST(request: Request, context: Context) {
  try { const { userId } = await sceneSession(request,true); return privateJson(await new SceneService().post(userId,(await context.params).sceneId,await readSceneBody(request))); } catch(e) { return sceneFailure(e); }
}
