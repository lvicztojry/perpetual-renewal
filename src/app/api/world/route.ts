import { privateJson } from "@/lib/http/private-response";
import { WorldService } from "@/lib/world/service";
import { readWorldBody } from "@/lib/world/validation";
import { worldFailure, worldSession } from "./http";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET creates the first world document if the account has none yet. */
export async function GET(request: Request) {
  try {
    const { userId } = await worldSession(request);
    const service = new WorldService();
    const [world, companions] = await Promise.all([service.read(userId), service.people(userId)]);
    return privateJson({ ...world, companions });
  } catch (error) { return worldFailure(error); }
}

/** POST applies one rules-checked action, or asks a companion to answer. */
export async function POST(request: Request) {
  try {
    const { userId } = await worldSession(request, true);
    const body = await readWorldBody(request);
    const service = new WorldService();
    const kind = (body as { kind?: unknown }).kind;
    if (kind === "talk") return privateJson(await service.talk(userId, body));
    if (kind === "remember") return privateJson(await service.remember(userId, body));
    return privateJson(await service.act(userId, body));
  } catch (error) { return worldFailure(error); }
}
