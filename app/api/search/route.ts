import { NextResponse } from "next/server";
import { checkRateLimit, getClientKey, rateLimitResponse } from "@/lib/rate-limit";

type SearchResult = { title: string; url: string; snippet: string };

function decodeHtml(value: string) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUrl(rawUrl: string) {
  const candidate = rawUrl.startsWith("//") ? `https:${rawUrl}` : rawUrl;
  try {
    const url = new URL(candidate);
    if (url.hostname.endsWith("duckduckgo.com") && url.pathname === "/l/") {
      const redirected = url.searchParams.get("uddg");
      if (redirected) return decodeURIComponent(redirected);
    }
    return url.toString();
  } catch {
    return "";
  }
}

function parseHtmlResults(html: string): SearchResult[] {
  const links = [...html.matchAll(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
  const snippets = [...html.matchAll(/<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi)];
  return links.slice(0, 8).map((match, index) => ({
    title: decodeHtml(match[2]),
    url: normalizeUrl(match[1]),
    snippet: decodeHtml(snippets[index]?.[1] || ""),
  })).filter((result) => result.title && result.url);
}

export async function GET(request: Request) {
  const rate = checkRateLimit(getClientKey(request, "search"), 20, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);
  const query = new URL(request.url).searchParams.get("q")?.trim() || "";
  if (!query) return NextResponse.json({ error: "Enter something to search for." }, { status: 400 });
  if (query.length > 200) return NextResponse.json({ error: "Searches must be 200 characters or fewer." }, { status: 400 });

  const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  try {
    const response = await fetch(searchUrl, {
      headers: { "User-Agent": "AI.com local assistant" },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return NextResponse.json({ error: "The web search service is unavailable right now." }, { status: 502 });
    const results = parseHtmlResults(await response.text());
    return NextResponse.json({ query, results });
  } catch {
    return NextResponse.json({ error: "Could not reach the web search service." }, { status: 502 });
  }
}
