"use client";

import { useEffect, useId, useState } from "react";
import { Code, Download } from "lucide-react";

export function MermaidDiagram({ chart }: { chart: string }) {
  const reactId = useId().replace(/:/g, "");
  const [svg, setSvg] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [showSource, setShowSource] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function render() {
      setRenderError(null);
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "neutral",
          securityLevel: "strict",
          fontFamily: "var(--font-epilogue), sans-serif",
        });

        const { svg: renderedSvg } = await mermaid.render(
          `undo-mermaid-${reactId}-${Date.now()}`,
          chart.trim()
        );
        if (!cancelled) {
          setSvg(renderedSvg);
        }
      } catch (err) {
        if (!cancelled) {
          setSvg(null);
          setRenderError(
            err instanceof Error ? err.message : "Could not render Mermaid diagram."
          );
        }
      }
    }

    render();
    return () => {
      cancelled = true;
    };
  }, [chart, reactId]);

  function handleDownloadSvg() {
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "uncomplicate-mindmap.svg";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="my-4 border-[3px] border-black bg-[#fafaf8] shadow-[5px_5px_0_#000]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-black bg-[#b8a1ff] px-3.5 py-2">
        <span className="text-xs font-black uppercase tracking-wider text-black">
          Visual Mind Map
        </span>
        <div className="flex items-center gap-2">
          {svg && (
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex items-center gap-1 border-2 border-black bg-[#d9ff5b] px-2.5 py-1 text-xs font-extrabold uppercase text-black shadow-[2px_2px_0_#000] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              <Download className="h-3 w-3" />
              <span>Download SVG</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSource((v) => !v)}
            className="inline-flex items-center gap-1 border-2 border-black bg-white px-2.5 py-1 text-xs font-extrabold uppercase text-black shadow-[2px_2px_0_#000] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            <Code className="h-3 w-3" />
            <span>{showSource ? "Hide source" : "Mermaid source"}</span>
          </button>
        </div>
      </div>

      <div className="p-4">
        {renderError && (
          <div className="mb-2 border-2 border-black bg-[#ff90e8] px-3 py-2 text-xs font-bold text-black">
            Diagram render issue: {renderError}
          </div>
        )}

        {svg && !showSource ? (
          <div
            className="flex justify-center overflow-x-auto border-2 border-black bg-white p-3"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <pre className="overflow-x-auto border-2 border-black bg-white p-3 font-mono text-xs text-black">
            {chart}
          </pre>
        )}
      </div>
    </div>
  );
}
