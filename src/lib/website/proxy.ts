import { lookup } from "node:dns/promises";
import http from "node:http";
import net from "node:net";
import type { Duplex } from "node:stream";
import { isPublicIp } from "./ip-classifier";

export interface GuardingProxy {
  readonly port: number;
  close: () => Promise<void>;
}

const MAX_REQUESTS = 150;
const MAX_TOTAL_BYTES = 15 * 1024 * 1024;

async function resolvePublicIp(hostname: string): Promise<string | null> {
  const clean = hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(clean)) {
    return isPublicIp(clean) ? clean : null;
  }
  try {
    const records = await lookup(clean, { all: true });
    if (records.length === 0) return null;
    for (const record of records) {
      if (!isPublicIp(record.address)) return null;
    }
    return records[0]?.address ?? null;
  } catch {
    return null;
  }
}

/**
 * Starts a loopback forward proxy that validates DNS -> public IP on every
 * request and connects directly to the validated IP to prevent DNS rebinding.
 */
export async function startGuardingProxy(): Promise<GuardingProxy> {
  let requestCount = 0;
  let totalBytes = 0;
  const openSockets = new Set<Duplex>();

  const server = http.createServer(async (req, res) => {
    requestCount += 1;
    if (requestCount > MAX_REQUESTS) {
      res.writeHead(429).end("Request limit exceeded");
      return;
    }

    let target: URL;
    try {
      target = new URL(req.url ?? "");
    } catch {
      res.writeHead(400).end("Invalid request URL");
      return;
    }

    if (target.protocol !== "http:") {
      res.writeHead(403).end("Blocked protocol");
      return;
    }
    const port = target.port ? Number(target.port) : 80;
    if (port !== 80) {
      res.writeHead(403).end("Blocked port");
      return;
    }

    const ip = await resolvePublicIp(target.hostname);
    if (!ip) {
      res.writeHead(403).end("Blocked non-public host");
      return;
    }

    const upstream = http.request(
      {
        host: ip,
        port,
        method: req.method,
        path: `${target.pathname}${target.search}`,
        headers: { ...req.headers, host: target.host },
      },
      (upRes) => {
        res.writeHead(upRes.statusCode ?? 502, upRes.headers);
        upRes.on("data", (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_TOTAL_BYTES) {
            upRes.destroy();
            res.destroy();
          }
        });
        upRes.pipe(res);
      },
    );
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502).end("Upstream error");
    });
    req.pipe(upstream);
  });

  server.on("connect", async (req, clientSocket, head) => {
    openSockets.add(clientSocket);
    clientSocket.on("close", () => openSockets.delete(clientSocket));

    requestCount += 1;
    if (requestCount > MAX_REQUESTS) {
      clientSocket.write("HTTP/1.1 429 Too Many Requests\r\n\r\n");
      clientSocket.destroy();
      return;
    }

    const raw = req.url ?? "";
    const lastColon = raw.lastIndexOf(":");
    const host = lastColon > 0 ? raw.slice(0, lastColon) : raw;
    const port = lastColon > 0 ? Number(raw.slice(lastColon + 1)) : 443;

    if (port !== 443 && port !== 80) {
      clientSocket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      clientSocket.destroy();
      return;
    }

    const ip = await resolvePublicIp(host);
    if (!ip) {
      clientSocket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      clientSocket.destroy();
      return;
    }

    const upstream = net.connect({ host: ip, port }, () => {
      clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if (head.length > 0) upstream.write(head);
      upstream.pipe(clientSocket);
      clientSocket.pipe(upstream);
    });

    openSockets.add(upstream);
    upstream.on("close", () => openSockets.delete(upstream));
    upstream.on("data", (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_TOTAL_BYTES) {
        upstream.destroy();
        clientSocket.destroy();
      }
    });
    upstream.on("error", () => clientSocket.destroy());
    clientSocket.on("error", () => upstream.destroy());
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Failed to bind guarding proxy");
  }

  return {
    port: address.port,
    close: () =>
      new Promise<void>((resolve) => {
        for (const s of openSockets) s.destroy();
        server.close(() => resolve());
      }),
  };
}
