"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Globe,
  HardDrive,
  Search,
  X,
} from "lucide-react";
import {
  TOOLS,
  TOOL_CATEGORIES,
  type ToolCategory,
  type ToolConfig,
  type ToolEngine,
} from "@/config/tools";
import { ToolIcon } from "@/components/ToolIcon";
import { SmartDropBox } from "@/components/SmartDropBox";
import { HeroDesktop } from "@/components/HeroDesktop";

type EngineFilter = "all" | ToolEngine;

function inputTypeLabel(inputType: ToolConfig["inputType"]): string {
  switch (inputType) {
    case "text":
      return "Text";
    case "image":
      return "Image";
    case "text-or-image":
      return "Text / Image";
    case "pdf":
      return "PDF";
    case "audio":
      return "Audio";
    case "video":
      return "Video";
    case "url":
      return "URL";
    case "numbers-price":
    case "numbers-loan":
      return "Numbers";
  }
}

const CATEGORY_ACCENT: Record<ToolCategory, { bg: string; img: string; label: string }> = {
  "Language & Text": { bg: "bg-[#ffd23f]", img: "/assets/img/idea.png", label: "Words & Tone" },
  "Code & Concepts": { bg: "bg-[#b8a1ff]", img: "/assets/img/cube.png", label: "Logic & Layout" },
  "Everyday & Safety": { bg: "bg-[#ff90e8]", img: "/assets/img/heart.png", label: "Life & Checks" },
  "Visual & Design": { bg: "bg-[#d9ff5b]", img: "/assets/img/palette.png", label: "Pixels & Type" },
  "Numbers & Files": { bg: "bg-[#ffd23f]", img: "/assets/img/tools.png", label: "Math, PDF & Audio" },
};

const TAPE_ITEMS = [
  `${TOOLS.length} UNDO TOOLS`,
  `${TOOLS.filter((t) => t.engine === "ai").length} AI TOOLS`,
  `${TOOLS.filter((t) => t.engine === "browser").length} BROWSER-ONLY`,
  "TEXT · IMAGE · VIDEO · PDF · AUDIO",
  "ZERO LOGIN",
  "8 MB MAX FILE",
];

export function HomeClient() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | ToolCategory>("All");
  const [engineFilter, setEngineFilter] = useState<EngineFilter>("all");

  const aiCount = TOOLS.filter((t) => t.engine === "ai").length;
  const browserCount = TOOLS.filter((t) => t.engine === "browser").length;
  const serverCount = TOOLS.filter((t) => t.engine === "server").length;

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOOLS.filter((tool) => {
      if (selectedCategory !== "All" && tool.category !== selectedCategory) {
        return false;
      }
      if (engineFilter !== "all" && tool.engine !== engineFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q) ||
        tool.inputType.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory, engineFilter]);

  const groupedTools = useMemo(() => {
    return TOOL_CATEGORIES.map((category) => ({
      category,
      tools: filteredTools.filter((t) => t.category === category),
    })).filter((group) => group.tools.length > 0);
  }, [filteredTools]);

  return (
    <div>
      {/* =========================================================
          BAND 1: LAVENDER GRID HERO + PLAYABLE DESKTOP
         ========================================================= */}
      <section className="nb-grid-lav border-b-[3px] border-black py-8 sm:py-12">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
          <h1
            className="font-black uppercase leading-[0.82] tracking-[-0.06em] text-black"
            style={{ fontSize: "clamp(46px, 9.2vw, 136px)" }}
          >
            <span>UNDO </span>
            <span className="nb-stroke-white">ANYTHING</span>
          </h1>

          <div className="mt-7 grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            {/* Left column: Tagline, Search, CTAs */}
            <div className="lg:col-span-5">
              <p className="text-2xl font-black uppercase leading-[1.06] tracking-[-0.04em] text-black sm:text-4xl">
                Break finished things{" "}
                <span className="inline-block -rotate-2 border-[3px] border-black bg-[#d9ff5b] px-2 py-0.5 shadow-[4px_4px_0_#000]">
                  back
                </span>{" "}
                <span className="inline-block rotate-1 border-[3px] border-black bg-[#ff90e8] px-2 py-0.5 shadow-[4px_4px_0_#000]">
                  into
                </span>{" "}
                <span className="inline-block -rotate-1 border-[3px] border-black bg-[#ffd23f] px-2 py-0.5 shadow-[4px_4px_0_#000]">
                  parts.
                </span>
              </p>

              <p className="mt-5 max-w-lg text-base font-semibold leading-relaxed text-black sm:text-lg">
                <strong>{TOOLS.length} single-purpose reverse tools.</strong> Decode slang, recipes,
                receipts, links, videos, PDFs, audio, and loans—no login, no database.
              </p>

              {/* Search Bar */}
              <div className="mt-6 relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-black"
                  strokeWidth={2.5}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${TOOLS.length} tools (receipt, PDF, BPM, link, loan)...`}
                  aria-label="Search tools"
                  className="nb-input w-full py-3.5 pl-10 pr-10 text-sm font-bold text-black placeholder:font-semibold placeholder:text-black/45"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 border-2 border-black bg-[#ff90e8] p-0.5 text-black"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2.75} />
                  </button>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3.5">
                <a
                  href="#smart-drop"
                  className="nb-btn bg-[#d9ff5b] px-5 py-3 text-xs sm:text-sm text-black"
                >
                  <span>Smart drop box</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2.75} />
                </a>
                <a
                  href="#all-tools"
                  className="nb-btn bg-white px-5 py-3 text-xs sm:text-sm text-black"
                >
                  <span>Browse all {TOOLS.length}</span>
                </a>
              </div>
            </div>

            {/* Right column: Playable draggable desktop */}
            <div className="lg:col-span-7">
              <HeroDesktop />
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          BAND 2: TICKER TAPE
         ========================================================= */}
      <div className="nb-tape" aria-hidden="true">
        <div className="nb-tape-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="nb-tape-set">
              {TAPE_ITEMS.map((item, idx) => (
                <span key={`${dup}-${idx}`} className="inline-flex items-center gap-6">
                  <span>{item}</span>
                  <span
                    className="nb-spark"
                    style={{
                      backgroundColor:
                        idx % 3 === 0 ? "#d9ff5b" : idx % 3 === 1 ? "#ff90e8" : "#ffd23f",
                    }}
                  />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* =========================================================
          BAND 3: SMART DROP BOX (SUN YELLOW)
         ========================================================= */}
      <SmartDropBox />

      {/* =========================================================
          BAND 4: ALL 40 TOOLS DIRECTORY (CRISP WHITE)
         ========================================================= */}
      <section id="all-tools" className="nb-grid-white py-14 sm:py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6 border-b-[3px] border-black pb-6">
            <div>
              <span className="inline-block -rotate-2 bg-black px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.08em] text-white">
                Directory
              </span>
              <h2 className="mt-3 text-4xl font-black uppercase leading-[0.88] tracking-[-0.05em] text-black sm:text-6xl">
                Tools people actually use
              </h2>
            </div>

            <span className="nb-stroke-big font-black leading-none tracking-[-0.06em] text-6xl sm:text-8xl">
              {String(filteredTools.length).padStart(2, "0")}
            </span>
          </div>

          {/* Filter Bar */}
          <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Filter by category"
            >
              <button
                type="button"
                onClick={() => setSelectedCategory("All")}
                className={`nb-btn px-3.5 py-2 text-xs ${
                  selectedCategory === "All"
                    ? "bg-black text-[#d9ff5b]"
                    : "bg-white text-black"
                }`}
              >
                All ({TOOLS.length})
              </button>
              {TOOL_CATEGORIES.map((category) => {
                const count = TOOLS.filter((t) => t.category === category).length;
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`nb-btn px-3.5 py-2 text-xs ${
                      active ? "bg-black text-[#d9ff5b]" : "bg-white text-black"
                    }`}
                  >
                    {category} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "all", label: "All engines" },
                  { id: "ai", label: `AI (${aiCount})` },
                  { id: "browser", label: `Browser-only (${browserCount})` },
                  { id: "server", label: `Web fetch (${serverCount})` },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setEngineFilter(option.id)}
                  className={`nb-btn px-3.5 py-2 text-xs ${
                    engineFilter === option.id
                      ? "bg-[#ff90e8] text-black"
                      : "bg-white text-black"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Grouped Tool Grid */}
          {groupedTools.length === 0 ? (
            <div className="nb-card mt-10 p-10 text-center">
              <p className="text-lg font-black uppercase text-black">
                No tools match &ldquo;{searchQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("All");
                  setEngineFilter("all");
                }}
                className="nb-btn mt-4 bg-[#d9ff5b] px-4 py-2 text-xs text-black"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="mt-12 space-y-14">
              {groupedTools.map((group) => {
                const style = CATEGORY_ACCENT[group.category];
                return (
                  <div key={group.category}>
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-black pb-3">
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={style.img}
                          alt={group.category}
                          className="h-11 w-11 object-contain drop-shadow-[3px_4px_0_#000]"
                        />
                        <div>
                          <span
                            className={`inline-block border-2 border-black px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${style.bg}`}
                          >
                            {style.label}
                          </span>
                          <h3 className="mt-0.5 text-2xl font-black uppercase tracking-[-0.04em] text-black">
                            {group.category}
                          </h3>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-black uppercase text-black">
                        {group.tools.length}{" "}
                        {group.tools.length === 1 ? "tool" : "tools"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {group.tools.map((tool) => {
                        const barColor =
                          tool.engine === "browser"
                            ? "bg-[#d9ff5b]"
                            : tool.engine === "server"
                              ? "bg-[#ffd23f]"
                              : style.bg;
                        return (
                          <Link
                            key={tool.id}
                            href={`/tools/${tool.id}`}
                            className="nb-card-hover group flex flex-col justify-between"
                          >
                            <div>
                              {/* Window top bar */}
                              <div
                                className={`flex items-center justify-between gap-2 border-b-[3px] border-black px-3.5 py-2 ${barColor}`}
                              >
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-black">
                                  <span className="h-2.5 w-2.5 rounded-full border-2 border-black bg-white" />
                                  {inputTypeLabel(tool.inputType)}
                                </span>

                                <span className="inline-flex items-center gap-1 border-2 border-black bg-white px-2 py-0.5 text-[10px] font-black uppercase text-black">
                                  {tool.engine === "browser" ? (
                                    <>
                                      <HardDrive className="h-2.5 w-2.5" />
                                      Browser
                                    </>
                                  ) : tool.engine === "server" ? (
                                    <>
                                      <Globe className="h-2.5 w-2.5" />
                                      Web
                                    </>
                                  ) : (
                                    <>
                                      <Cpu className="h-2.5 w-2.5" />
                                      AI
                                    </>
                                  )}
                                </span>
                              </div>

                              <div className="p-4 sm:p-5">
                                <div className="flex items-center gap-3">
                                  <span className="inline-grid h-10 w-10 shrink-0 place-items-center border-[3px] border-black bg-[#fafaf8] text-black shadow-[3px_3px_0_#000] group-hover:bg-[#d9ff5b] transition-colors">
                                    <ToolIcon
                                      name={tool.icon}
                                      className="h-5 w-5"
                                      strokeWidth={2.25}
                                    />
                                  </span>
                                  <div>
                                    <h4 className="text-xl font-black tracking-[-0.03em] text-black">
                                      {tool.name}
                                    </h4>
                                    {tool.status === "beta" && (
                                      <span className="inline-block border-2 border-black bg-[#ffd23f] px-1.5 py-0.5 text-[10px] font-black uppercase">
                                        Beta test
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <p className="mt-3 text-sm font-semibold leading-snug text-black/80">
                                  {tool.description}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center justify-between border-t-2 border-black/15 px-4 py-2.5 text-xs font-black uppercase tracking-wide text-black">
                              <span className="font-mono text-[11px] text-black/55">
                                /{tool.id}
                              </span>
                              <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                                Open
                                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.75} />
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
