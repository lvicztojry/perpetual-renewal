import { AuthenticationRequiredError, getOptionalSession } from "@/lib/auth/session";
import { privateJson } from "@/lib/http/private-response";
import { persistenceUnavailableResponse } from "@/lib/http/persistence-errors";
import { isTrustedMutationOrigin } from "@/lib/http/request-origin";
import { WorldError } from "@/lib/world/rules";
import { WorldRequestError } from "@/lib/world/validation";
export async function worldSession(request: Request, mutation = false) {
  const session = await getOptionalSession();
  if (!session) throw new AuthenticationRequiredError();
  if (mutation && !isTrustedMutationOrigin(request)) throw new WorldError(403, "world_origin", "仅允许同源请求。");
  return session;
}
export function worldFailure(error: unknown) {
  if (error instanceof AuthenticationRequiredError) return privateJson({ error: "请先登录。" }, { status: 401 });
  if (error instanceof WorldError) return privateJson({ error: error.message, code: error.code }, { status: error.status });
  if (error instanceof WorldRequestError) return privateJson({ error: error.message, code: error.code }, { status: error.status });
  const databaseError = error as { code?: string; meta?: { modelName?: unknown; table?: unknown } } | null;
  const table = databaseError?.meta?.table;
  if (databaseError?.code === "P2021" && (databaseError.meta?.modelName === "WorldWorkspace" || (typeof table === "string" && /(^|\.)WorldWorkspace$/.test(table)))) {
    return privateJson({ error: "像素世界的存档表还未初始化。数据库迁移完成后，请重新读取。", code: "world_schema_pending" }, { status: 503 });
  }
  const unavailable = persistenceUnavailableResponse(error, "world");
  if (unavailable) return unavailable;
  return privateJson({ error: "像素世界暂时不可用，请稍后重试。", code: "world_unavailable" }, { status: 503 });
}
