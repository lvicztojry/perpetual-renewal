import { AuthenticationRequiredError } from "@/lib/auth/session";
import { JsonRequestError, readLimitedJsonObject } from "@/lib/http/json";
import { privateJson } from "@/lib/http/private-response";
import { createCoopDeviceCode, disconnectCoopDevice, isCoopDeviceOrigin, redeemCoopDeviceCode } from "@/lib/world/coop-device-session";
import { worldFailure, worldSession } from "../../http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isCoopDeviceOrigin(request)) {
    return privateJson({ error: "设备授权仅在已配置的 HTTPS 服务上开放。" }, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    return privateJson({ error: "请求必须为 JSON。" }, { status: 415 });
  }
  try {
    const body = await readLimitedJsonObject(request, 1024);
    switch (body.action) {
      case "create": {
        if (!isCoopDeviceOrigin(request, "browser")) {
          return privateJson({ error: "请在联机服务的网页版中生成设备连接码。" }, { status: 403 });
        }
        if (request.headers.has("authorization")) throw new AuthenticationRequiredError();
        return privateJson(await createCoopDeviceCode(await worldSession(request, true)));
      }
      case "redeem": {
        if (request.headers.has("cookie") || request.headers.has("authorization")) throw new AuthenticationRequiredError();
        return privateJson(await redeemCoopDeviceCode(body.code));
      }
      case "disconnect": {
        disconnectCoopDevice(request);
        return privateJson({ ok: true });
      }
      default:
        return privateJson({ error: "未知设备授权指令。" }, { status: 400 });
    }
  } catch (error) {
    if (error instanceof JsonRequestError) return privateJson({ error: "设备授权请求格式无效。" }, { status: 400 });
    return worldFailure(error);
  }
}
