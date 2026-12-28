import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { getServerSession } from "next-auth";
import { authOptions } from "@/auth";
import { checkRateLimit, getClientKey, rateLimitResponse } from "@/lib/rate-limit";

const execFileAsync = promisify(execFile);
const RECOMMENDED_DOWNLOADS = new Set([
  "qwen3.5:2b",
  "gemma3:4b",
  "qwen2.5-coder:3b",
  "deepseek-r1:1.5b",
]);

function isHiddenModel(name: string) {
  return /^(mixtral|mistral|llama3\.1|llama3\.2|gemma4:12b|qwen:latest)(:|$)/i.test(name.trim());
}

export async function GET() {
  const ollamaBaseUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
  const defaultModel = process.env.OLLAMA_MODEL || "llama3.1";

  try {
    const response = await fetch(`${ollamaBaseUrl}/api/tags`, { cache: "no-store" });
    if (!response.ok) return NextResponse.json({ models: [], defaultModel, available: false });

    const data = (await response.json()) as { models?: Array<{ name?: string }> };
    const models = (data.models || [])
      .map((model) => model.name)
      .filter((name): name is string => typeof name === "string" && name.length > 0 && !isHiddenModel(name));
    return NextResponse.json({ models, defaultModel, available: true });
  } catch {
    return NextResponse.json({ models: [], defaultModel, available: false });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Sign in to manage models." }, { status: 401 });
  const rate = checkRateLimit(getClientKey(request, "models"), 10, 10 * 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);
  const body = await request.json().catch(() => ({})) as { model?: unknown; action?: unknown };
  const model = typeof body.model === "string" ? body.model.trim() : "";
  if (!model || !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/.test(model)) {
    return NextResponse.json({ error: "That model name is not valid." }, { status: 400 });
  }
  if (isHiddenModel(model)) return NextResponse.json({ error: "That model is hidden from the AI.com model list." }, { status: 404 });

  if (body.action === "pull") {
    if (!RECOMMENDED_DOWNLOADS.has(model)) return NextResponse.json({ error: "That model is not in the safe download catalog." }, { status: 400 });
    try {
      await execFileAsync("ollama", ["pull", model], { windowsHide: true, timeout: 15 * 60 * 1000, maxBuffer: 2 * 1024 * 1024 });
      return NextResponse.json({ model, downloaded: true });
    } catch {
      return NextResponse.json({ error: "Ollama could not download that model. Make sure Ollama is installed and running." }, { status: 503 });
    }
  }

  const ollamaBaseUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
  const contextSize = Number(process.env.OLLAMA_NUM_CTX || "2048");
  try {
    const tagsResponse = await fetch(`${ollamaBaseUrl}/api/tags`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!tagsResponse.ok) return NextResponse.json({ error: "Ollama is not reachable. Start Ollama and try again." }, { status: 503 });
    const tagsData = await tagsResponse.json() as { models?: Array<{ name?: string }> };
    const installedModels = (tagsData.models || []).map((item) => item.name).filter((name): name is string => typeof name === "string" && !isHiddenModel(name));
    if (!installedModels.includes(model)) return NextResponse.json({ error: "That model is not downloaded on this computer." }, { status: 404 });

    const runningResponse = await fetch(`${ollamaBaseUrl}/api/ps`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!runningResponse.ok) return NextResponse.json({ error: "Could not inspect Ollama's running models." }, { status: 503 });
    const runningData = await runningResponse.json() as { models?: Array<{ name?: string; model?: string }> };
    const runningModels = [...new Set((runningData.models || []).map((item) => item.name || item.model).filter((name): name is string => Boolean(name)))];
    const unloaded: string[] = [];
    for (const runningModel of runningModels) {
      if (runningModel === model) continue;
      const unloadResponse = await fetch(`${ollamaBaseUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: runningModel, prompt: "", stream: false, keep_alive: 0 }),
        signal: AbortSignal.timeout(15_000),
      });
      await unloadResponse.text().catch(() => undefined);
      if (!unloadResponse.ok) return NextResponse.json({ error: `Could not unload ${runningModel}.` }, { status: 503 });
      unloaded.push(runningModel);
    }

    const preloadResponse = await fetch(`${ollamaBaseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt: "", stream: false, keep_alive: "5m", options: { num_ctx: contextSize } }),
      signal: AbortSignal.timeout(120_000),
    });
    const preloadData = await preloadResponse.json().catch(() => ({})) as { error?: string };
    if (!preloadResponse.ok) return NextResponse.json({ error: preloadData.error || "The selected model could not be loaded." }, { status: 503 });
    return NextResponse.json({ model, unloaded, loaded: true });
  } catch {
    return NextResponse.json({ error: "Ollama could not load the selected model." }, { status: 503 });
  }
}
