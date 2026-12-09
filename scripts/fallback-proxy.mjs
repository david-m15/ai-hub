import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const fallback = fs.readFileSync(path.join(root, "..", "public", "server-off.html"));
const targetPort = 3001;
const listenPort = 3000;

function sendFallback(response) {
  response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  response.end(fallback);
}

const server = http.createServer((request, response) => {
  const proxy = http.request({ hostname: "127.0.0.1", port: targetPort, method: request.method, path: request.url, headers: request.headers }, (upstream) => {
    response.writeHead(upstream.statusCode || 502, upstream.headers);
    upstream.pipe(response);
  });
  proxy.on("error", () => sendFallback(response));
  request.pipe(proxy);
});

server.on("upgrade", (request, socket, head) => {
  const upstream = http.request({ hostname: "127.0.0.1", port: targetPort, method: request.method, path: request.url, headers: request.headers });
  upstream.on("upgrade", (response, upstreamSocket, upstreamHead) => {
    socket.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(response.headers).map(([key, value]) => `${key}: ${value}`).join("\r\n")}\r\n\r\n`);
    if (upstreamHead.length) socket.write(upstreamHead);
    upstreamSocket.pipe(socket).pipe(upstreamSocket);
  });
  upstream.on("error", () => socket.destroy());
  upstream.end(head);
});

server.listen(listenPort, "127.0.0.1", () => {
  console.log(`AI.com fallback listener available on http://127.0.0.1:${listenPort}`);
});

