import { AuthenticationRequiredError, getOptionalSession } from "@/lib/auth/session";
import { privateJson } from "@/lib/http/private-response";
import { isTrustedMutationOrigin } from "@/lib/http/request-origin";
import { SceneError } from "@/lib/scenes/validation";
export async function sceneSession(request: Request, mutation = false) {
  const session = await getOptionalSession(); if (!session) throw new AuthenticationRequiredError();
  if (mutation && !isTrustedMutationOrigin(request)) throw new SceneError(403,"scene_origin","仅允许同源请求。"); return session;
}
export function sceneFailure(error: unknown) {
  if (error instanceof AuthenticationRequiredError) return privateJson({ error:"请先登录。" },{ status:401 });
  if (error instanceof SceneError) return privateJson({ error:error.message,code:error.code },{ status:error.status });
  return privateJson({ error:"场景暂时不可用，请稍后重试。",code:"scene_unavailable" },{ status:503 });
}
