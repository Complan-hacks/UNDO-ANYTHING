import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  assertSafePublicUrl,
  readTextWithLimit,
} from "@/lib/ssrfSafeFetch";

const USER_AGENT =
  "Mozilla/5.0 (compatible; UndoAnything/1.0; +https://localhost)";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "local-client";
}

export interface RedirectHop {
  url: string;
  status: number;
  location?: string;
}

export interface ExtractedAsset {
  url: string;
  kind: "image" | "icon" | "media" | "file";
  label: string;
}

function resolveAttrUrl(raw: string, baseUrl: string): string | null {
  const cleaned = raw.trim();
  if (!cleaned || cleaned.startsWith("data:") || cleaned.startsWith("javascript:")) {
    return null;
  }
  try {
    const u = new URL(cleaned, baseUrl);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const limit = checkRateLimit(`net:${getClientIp(req)}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: limit.reason ?? "Rate limit reached." },
      { status: 429 }
    );
  }

  let body: { mode?: string; url?: string };
  try {
    body = (await req.json()) as { mode?: string; url?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const mode = String(body.mode ?? "").trim();
  const rawUrl = String(body.url ?? "").trim();
  if (!rawUrl) {
    return NextResponse.json({ error: "Please enter a URL." }, { status: 400 });
  }

  if (mode === "unshort") {
    const hops: RedirectHop[] = [];
    let currentUrl = rawUrl;

    try {
      for (let i = 0; i < 10; i++) {
        const safeUrl = await assertSafePublicUrl(currentUrl);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);

        let res: Response;
        try {
          res = await fetch(safeUrl.toString(), {
            method: "HEAD",
            redirect: "manual",
            headers: { "User-Agent": USER_AGENT },
            signal: controller.signal,
          });
          // Some shorteners block HEAD (405/403); retry with GET
          if (res.status === 405 || res.status === 403 || res.status === 501) {
            res = await fetch(safeUrl.toString(), {
              method: "GET",
              redirect: "manual",
              headers: { "User-Agent": USER_AGENT },
              signal: controller.signal,
            });
          }
        } finally {
          clearTimeout(timer);
        }

        const locHeader = res.headers.get("location");
        if (locHeader && res.status >= 300 && res.status < 400) {
          const nextResolved = new URL(locHeader, safeUrl.toString()).toString();
          hops.push({
            url: safeUrl.toString(),
            status: res.status,
            location: nextResolved,
          });
          currentUrl = nextResolved;
          continue;
        }

        hops.push({
          url: safeUrl.toString(),
          status: res.status,
        });

        const parsedFinal = new URL(safeUrl.toString());
        return NextResponse.json({
          finalUrl: safeUrl.toString(),
          hostname: parsedFinal.hostname,
          protocol: parsedFinal.protocol,
          hops,
        });
      }

      return NextResponse.json(
        { error: "Stopped after 10 redirects (possible redirect loop)." },
        { status: 400 }
      );
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Could not inspect URL." },
        { status: 400 }
      );
    }
  }

  if (mode === "unasset") {
    try {
      let currentUrl = rawUrl;
      let finalRes: Response | null = null;
      let finalUrl = rawUrl;

      for (let i = 0; i < 6; i++) {
        const safeUrl = await assertSafePublicUrl(currentUrl);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
          const res = await fetch(safeUrl.toString(), {
            method: "GET",
            redirect: "manual",
            headers: {
              "User-Agent": USER_AGENT,
              Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
            },
            signal: controller.signal,
          });
          const loc = res.headers.get("location");
          if (loc && res.status >= 300 && res.status < 400) {
            currentUrl = new URL(loc, safeUrl.toString()).toString();
            continue;
          }
          finalRes = res;
          finalUrl = safeUrl.toString();
          break;
        } finally {
          clearTimeout(timer);
        }
      }

      if (!finalRes) {
        return NextResponse.json({ error: "Too many redirects." }, { status: 400 });
      }
      if (!finalRes.ok) {
        return NextResponse.json(
          { error: `Page returned HTTP ${finalRes.status}.` },
          { status: 400 }
        );
      }

      const contentType = finalRes.headers.get("content-type") ?? "";
      if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
        return NextResponse.json(
          { error: `URL is not an HTML page (${contentType || "unknown type"}).` },
          { status: 400 }
        );
      }

      const html = await readTextWithLimit(finalRes, 2 * 1024 * 1024);
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const pageTitle = titleMatch
        ? titleMatch[1].replace(/\s+/g, " ").trim()
        : finalUrl;

      const seen = new Set<string>();
      const assets: ExtractedAsset[] = [];

      function pushAsset(url: string | null, kind: ExtractedAsset["kind"], label: string) {
        if (!url || seen.has(url) || assets.length >= 120) return;
        seen.add(url);
        assets.push({ url, kind, label });
      }

      // Meta OG/Twitter images
      for (const m of html.matchAll(
        /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/gi
      )) {
        pushAsset(resolveAttrUrl(m[1], finalUrl), "image", "Social preview image");
      }

      // Favicons / Apple touch icons
      for (const m of html.matchAll(
        /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/gi
      )) {
        pushAsset(resolveAttrUrl(m[1], finalUrl), "icon", "Site icon");
      }

      // <img> tags
      for (const m of html.matchAll(
        /<img[^>]+src=["']([^"']+)["'][^>]*>/gi
      )) {
        const altMatch = m[0].match(/alt=["']([^"']*)["']/i);
        const label = altMatch?.[1]?.trim() || "Image";
        pushAsset(resolveAttrUrl(m[1], finalUrl), "image", label);
      }

      // <video> / <audio> / <source>
      for (const m of html.matchAll(
        /<(?:video|audio|source)[^>]+src=["']([^"']+)["']/gi
      )) {
        pushAsset(resolveAttrUrl(m[1], finalUrl), "media", "Media source");
      }

      // Direct downloadable asset links
      for (const m of html.matchAll(
        /<a[^>]+href=["']([^"']+\.(?:pdf|zip|svg|png|jpe?g|webp|mp3|wav|mp4|woff2?|csv|json)(?:\?[^"']*)?)["']/gi
      )) {
        const resolved = resolveAttrUrl(m[1], finalUrl);
        const ext = m[1].split(".").pop()?.split("?")[0]?.toUpperCase() || "FILE";
        pushAsset(resolved, "file", `${ext} download`);
      }

      const inlineSvgCount = (html.match(/<svg[\s>]/gi) ?? []).length;

      return NextResponse.json({
        finalUrl,
        pageTitle,
        assets,
        inlineSvgCount,
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Could not extract assets." },
        { status: 400 }
      );
    }
  }

  return NextResponse.json({ error: `Unsupported mode "${mode}".` }, { status: 400 });
}
