"use client";

import { AlertTriangle, ExternalLink, Info, ShieldAlert } from "lucide-react";
import type { ToolConfig } from "@/config/tools";
import type { OpenFoodFactsSummary } from "@/lib/openFoodFacts";
import { MermaidDiagram } from "@/components/MermaidDiagram";

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={idx} className="font-black text-black">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={idx}
          className="border-2 border-black bg-[#ffd23f] px-1.5 py-0.5 font-mono text-xs font-bold text-black"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{token}</span>;
  });
}

function parseDangerLevel(text: string): {
  level: "Green" | "Yellow" | "Orange" | "Red" | "Black" | "Not enough information" | null;
} {
  const match = text.match(
    /danger\s*level[^:\n]*:\s*\*?\*?\s*(green|yellow|orange|red|black|not enough information)/i
  );
  if (!match) return { level: null };
  const raw = match[1].toLowerCase();
  if (raw === "green") return { level: "Green" };
  if (raw === "yellow") return { level: "Yellow" };
  if (raw === "orange") return { level: "Orange" };
  if (raw === "red") return { level: "Red" };
  if (raw === "black") return { level: "Black" };
  return { level: "Not enough information" };
}

const DANGER_STYLES: Record<string, string> = {
  Green: "bg-[#d9ff5b] text-black",
  Yellow: "bg-[#ffd23f] text-black",
  Orange: "bg-[#fb923c] text-black",
  Red: "bg-[#ef4444] text-white",
  Black: "bg-black text-white",
  "Not enough information": "bg-[#fafaf8] text-black",
};

export function ResultRenderer({
  tool,
  text,
  openFoodFacts,
}: {
  tool: ToolConfig;
  text: string;
  openFoodFacts?: OpenFoodFactsSummary | null;
}) {
  const dangerInfo = tool.id === "unpack" ? parseDangerLevel(text) : { level: null };
  const segments = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-4">
      {tool.id === "unpack" && dangerInfo.level && (
        <div
          className={`inline-flex items-center gap-2 border-[3px] border-black px-3.5 py-1.5 text-xs font-black uppercase tracking-wider shadow-[4px_4px_0_#000] ${DANGER_STYLES[dangerInfo.level]}`}
        >
          <span>Danger Level: {dangerInfo.level}</span>
        </div>
      )}

      {tool.id === "unpack" && openFoodFacts?.found && (
        <div className="border-[3px] border-black bg-[#b8a1ff] p-3.5 text-xs text-black shadow-[4px_4px_0_#000]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black uppercase">
              Open Food Facts match: {openFoodFacts.productName ?? "Packaged Product"}
              {openFoodFacts.brands ? ` (${openFoodFacts.brands})` : ""}
            </span>
            {openFoodFacts.sourceUrl && (
              <a
                href={openFoodFacts.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 border-2 border-black bg-white px-2 py-0.5 font-extrabold uppercase text-black hover:bg-[#d9ff5b]"
              >
                <span>View source</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          {openFoodFacts.servingSize && (
            <p className="mt-1.5 font-bold text-black">
              Recorded serving size:{" "}
              <span className="font-mono bg-white px-1.5 py-0.5 border border-black">
                {openFoodFacts.servingSize}
              </span>
            </p>
          )}
        </div>
      )}

      {(tool.id === "uncook" || tool.id === "unfont" || tool.id === "unprompt") && (
        <div className="flex items-center gap-2 border-[3px] border-black bg-[#ffd23f] px-3.5 py-2 text-xs font-extrabold text-black shadow-[3px_3px_0_#000]">
          <Info className="h-4 w-4 shrink-0" strokeWidth={2.5} />
          <span>Best guess — generated from visual cues; treat details as estimates.</span>
        </div>
      )}

      {tool.id === "unscam" && (
        <div className="flex items-center gap-2 border-[3px] border-black bg-[#ffd23f] px-3.5 py-2 text-xs font-extrabold text-black shadow-[3px_3px_0_#000]">
          <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={2.5} />
          <span>
            Unscam checks for warning signs only and never certifies any message as safe.
          </span>
        </div>
      )}

      {tool.id === "unstain" && (
        <div className="flex items-center gap-2 border-[3px] border-black bg-[#ff90e8] px-3.5 py-2 text-xs font-extrabold text-black shadow-[3px_3px_0_#000]">
          <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={2.5} />
          <span>
            Warning: Never mix cleaning chemicals (e.g. bleach with ammonia or vinegar).
          </span>
        </div>
      )}

      {tool.id === "unterms" && (
        <div className="flex items-center gap-2 border-[3px] border-black bg-[#ffd23f] px-3.5 py-2 text-xs font-extrabold text-black shadow-[3px_3px_0_#000]">
          <Info className="h-4 w-4 shrink-0" strokeWidth={2.5} />
          <span>Summary only — not legal advice.</span>
        </div>
      )}

      {/* Markdown body */}
      <div className="space-y-3 text-sm font-medium leading-relaxed text-black">
        {segments.map((segment, segIdx) => {
          if (segment.startsWith("```") && segment.endsWith("```")) {
            const firstNewline = segment.indexOf("\n");
            const lang =
              firstNewline !== -1 ? segment.slice(3, firstNewline).trim().toLowerCase() : "";
            const body =
              firstNewline !== -1
                ? segment.slice(firstNewline + 1, -3).trim()
                : segment.slice(3, -3).trim();

            if (lang === "mermaid") {
              return <MermaidDiagram key={segIdx} chart={body} />;
            }

            return (
              <pre
                key={segIdx}
                className="overflow-x-auto border-[3px] border-black bg-[#fafaf8] p-3.5 font-mono text-xs text-black shadow-[4px_4px_0_#000]"
              >
                {body}
              </pre>
            );
          }

          const lines = segment.split("\n");
          return (
            <div key={segIdx} className="space-y-2">
              {lines.map((rawLine, lineIdx) => {
                const line = rawLine.trimEnd();
                if (!line.trim()) return null;

                if (line.startsWith("### ")) {
                  return (
                    <h3
                      key={lineIdx}
                      className="pt-2 text-base font-black uppercase tracking-tight text-black"
                    >
                      {renderInline(line.slice(4))}
                    </h3>
                  );
                }
                if (line.startsWith("## ") || line.startsWith("# ")) {
                  const sliceAt = line.startsWith("## ") ? 3 : 2;
                  return (
                    <h2
                      key={lineIdx}
                      className="pt-2 text-lg font-black uppercase tracking-tight text-black"
                    >
                      {renderInline(line.slice(sliceAt))}
                    </h2>
                  );
                }

                const bulletMatch = line.match(/^(\s*)[-*]\s+(.*)$/);
                if (bulletMatch) {
                  return (
                    <div key={lineIdx} className="flex items-start gap-2.5 pl-1">
                      <span className="mt-2 h-2 w-2 shrink-0 border border-black bg-[#d9ff5b]" />
                      <p className="flex-1">{renderInline(bulletMatch[2])}</p>
                    </div>
                  );
                }

                const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
                if (numMatch) {
                  return (
                    <div key={lineIdx} className="flex items-start gap-2.5 pl-1">
                      <span className="mt-0.5 inline-block border border-black bg-black px-1.5 py-0.5 font-mono text-[10px] font-black text-[#d9ff5b]">
                        {numMatch[1]}
                      </span>
                      <p className="flex-1">{renderInline(numMatch[2])}</p>
                    </div>
                  );
                }

                return <p key={lineIdx}>{renderInline(line)}</p>;
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
