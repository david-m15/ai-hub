import { NextResponse } from "next/server";
import { checkRateLimit, getClientKey, rateLimitResponse } from "@/lib/rate-limit";

const HORDE_URL = "https://aihorde.net/api";
const ANONYMOUS_KEY = "0000000000";

function hordeHeaders(apiKey: string) {
  return { "Content-Type": "application/json", apikey: apiKey, "Client-Agent": "ai-com/1.0" };
}

export async function POST(request: Request) {
  const rate = checkRateLimit(getClientKey(request, "images"), 5, 10 * 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);
  const body = await request.json().catch(() => ({})) as { prompt?: unknown };
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return NextResponse.json({ error: "Describe the image you want to create." }, { status: 400 });
  if (prompt.length > 800) return NextResponse.json({ error: "Image prompts must be 800 characters or fewer." }, { status: 400 });

  const apiKey = process.env.AI_HORDE_API_KEY?.trim() || ANONYMOUS_KEY;
  try {
    const response = await fetch(`${HORDE_URL}/v2/generate/async`, {
      method: "POST",
      headers: hordeHeaders(apiKey),
      body: JSON.stringify({
        prompt,
        params: { width: 512, height: 512, steps: 20, n: 1 },
        models: ["stable_diffusion"],
        nsfw: false,
        censor_nsfw: true,
        r2: true,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await response.json().catch(() => ({})) as { id?: string; message?: string };
    if (!response.ok || !data.id) return NextResponse.json({ error: data.message || "The free image service is busy right now." }, { status: 502 });
    return NextResponse.json({ id: data.id, prompt }, { status: 202 });
  } catch {
    return NextResponse.json({ error: "Could not reach the free image service." }, { status: 502 });
  }
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) return NextResponse.json({ error: "An image job id is required." }, { status: 400 });

  const apiKey = process.env.AI_HORDE_API_KEY?.trim() || ANONYMOUS_KEY;
  try {
    const checkResponse = await fetch(`${HORDE_URL}/v2/generate/check/${encodeURIComponent(id)}`, {
      headers: hordeHeaders(apiKey),
      signal: AbortSignal.timeout(15_000),
    });
    const checkData = await checkResponse.json().catch(() => ({})) as { finished?: number; faulted?: boolean; message?: string; processing?: number; queue_position?: number };
    if (!checkResponse.ok) return NextResponse.json({ error: checkData.message || "Could not check the image job." }, { status: 502 });
    if (checkData.faulted) return NextResponse.json({ error: checkData.message || "The free image service could not complete that request." }, { status: 502 });
    if (checkData.finished !== 1) return NextResponse.json({ status: "pending", processing: checkData.processing || 0, queuePosition: checkData.queue_position || 0 });

    const statusResponse = await fetch(`${HORDE_URL}/v2/generate/status/${encodeURIComponent(id)}`, {
      headers: hordeHeaders(apiKey),
      signal: AbortSignal.timeout(15_000),
    });
    const statusData = await statusResponse.json().catch(() => ({})) as { generations?: Array<{ img?: string }>; message?: string };
    const image = statusData.generations?.[0]?.img;
    if (!statusResponse.ok || !image) return NextResponse.json({ error: statusData.message || "The image service finished without an image." }, { status: 502 });
    return NextResponse.json({ status: "complete", image });
  } catch {
    return NextResponse.json({ error: "Could not reach the free image service." }, { status: 502 });
  }
}
