import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const node = process.execPath;
const fallback = spawn(node, [path.join(root, "fallback-proxy.mjs")], { detached: true, stdio: "ignore", windowsHide: true });
fallback.unref();

const nextBin = path.join(root, "..", "node_modules", "next", "dist", "bin", "next");
const app = spawn(node, [nextBin, "dev", "-p", "3001"], { stdio: "inherit", windowsHide: true });
app.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));

