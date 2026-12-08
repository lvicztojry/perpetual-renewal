import { createHash, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";

const loopback = "127.0.0.1";
const maxBodyBytes = 8 * 1024;
const maxMessages = 50;
const messageLifetimeMs = 30 * 60 * 1000;
const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);
const digest = (value) => createHash("sha256").update(value).digest();

function authLink(text, appOrigin) {
  const candidates = text.match(/https?:\/\/\S+/g);
  if (candidates?.length !== 1 || !URL.canParse(candidates[0])) return;
  const link = new URL(candidates[0]);
  if (link.origin === appOrigin &&
      (link.pathname === "/verify-email" || link.pathname === "/reset-password") &&
      /^#token=[A-Za-z0-9_-]{16,512}$/.test(link.hash) &&
      candidates[0] === `${appOrigin}${link.pathname}${link.hash}`) return link;
}

function renderInbox(messages) {
  const now = Date.now();
  const items = [...messages].reverse().filter(({ expiresAt }) => expiresAt > now).map(({ to, subject, link }) => `
    <li><strong>${escapeHtml(subject)}</strong> · ${escapeHtml(to)}<br>
      <a href="${escapeHtml(link.href)}" rel="noreferrer">${link.pathname === "/verify-email" ? "验证邮箱" : "重设密码"}</a></li>`);
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>生生不息 · 本地收件箱</title></head><body><main>
<h1>本地收件箱</h1><p>验证和重设密码邮件保留 30 分钟。提交申请后，刷新此页查看邮件。</p>
<p><a href="/">刷新收件箱</a></p>
${items.length ? `<ul>${items.join("")}</ul>` : "<p>暂时没有邮件。</p>"}
</main></body></html>`;
}

export async function startLocalInbox({ appOrigin, key }) {
  if (typeof appOrigin !== "string" || !/^http:\/\/127\.0\.0\.1:[1-9][0-9]{0,4}$/.test(appOrigin) ||
      !URL.canParse(appOrigin) || typeof key !== "string" || !/^[!-~]{1,1024}$/.test(key)) {
    throw new Error("Invalid local inbox configuration.");
  }
  const app = new URL(appOrigin).origin;
  const expectedAuthorization = digest(`Bearer ${key}`);
  const messages = new Set();
  let closePromise;

  const server = createServer({ headersTimeout: 5_000, requestTimeout: 10_000, connectionsCheckingInterval: 1_000 },
    async (request, response) => {
      response.setHeader("Cache-Control", "no-store");
      response.setHeader("Content-Security-Policy", "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
      response.setHeader("Referrer-Policy", "no-referrer");
      response.setHeader("X-Content-Type-Options", "nosniff");
      response.setHeader("X-Frame-Options", "DENY");
      response.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      response.setHeader("Connection", "close");
      const finish = (status) => response.writeHead(status).end();

      try {
        const host = `${loopback}:${server.address().port}`;
        const { origin, "sec-fetch-site": fetchSite, "sec-fetch-mode": fetchMode, "sec-fetch-dest": fetchDest } = request.headers;
        if (request.headersDistinct.host?.length !== 1 || request.headers.host !== host ||
            (fetchSite !== undefined && !["none", "same-origin", "same-site"].includes(fetchSite))) return finish(403);

        if (request.url === "/" && request.method === "GET") {
          // Browsers send the site and mode together. Node fetch sends only a mode.
          if ((fetchSite !== undefined && fetchMode !== undefined && fetchMode !== "navigate") ||
              (fetchDest !== undefined && fetchDest !== "document") ||
              (origin !== undefined && origin !== app && origin !== `http://${host}`)) return finish(403);
          return response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(renderInbox(messages));
        }
        if (request.url !== "/mail") return finish(404);
        if (request.method !== "POST") return finish(405);
        if (origin !== undefined) return finish(403);
        if (request.headersDistinct.authorization?.length !== 1 ||
            !timingSafeEqual(digest(request.headers.authorization), expectedAuthorization)) return finish(401);
        if (request.headers["content-type"]?.split(";", 1)[0].trim().toLowerCase() !== "application/json") return finish(415);

        if (Number(request.headers["content-length"]) > maxBodyBytes) return finish(413);
        const chunks = [];
        let size = 0;
        for await (const chunk of request.iterator({ destroyOnReturn: false })) {
          size += chunk.length;
          if (size > maxBodyBytes) return finish(413);
          chunks.push(chunk);
        }
        if (closePromise || response.destroyed) return;

        const message = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!message || ![message.from, message.to, message.subject, message.text].every(
          (value) => typeof value === "string" && value.trim()
        )) return finish(400);
        const link = authLink(message.text, app);
        if (!link) return finish(400);

        if (messages.size === maxMessages) {
          const oldest = messages.values().next().value;
          clearTimeout(oldest.timer);
          messages.delete(oldest);
        }
        const entry = { to: message.to, subject: message.subject, link, expiresAt: Date.now() + messageLifetimeMs };
        entry.timer = setTimeout(() => messages.delete(entry), messageLifetimeMs).unref();
        messages.add(entry);
        return finish(204);
      } catch {
        if (!response.destroyed && !response.headersSent) finish(400);
      }
    });

  server.maxConnections = 32;
  server.setTimeout(10_000);
  const listening = once(server, "listening");
  server.listen(0, loopback);
  await listening;

  return {
    origin: `http://${loopback}:${server.address().port}`,
    close() {
      if (!closePromise) {
        for (const { timer } of messages) clearTimeout(timer);
        messages.clear();
        closePromise = new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
        server.closeAllConnections();
      }
      return closePromise;
    }
  };
}
