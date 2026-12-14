import Link from "next/link";

import { TOOLS } from "@/config/tools";

export function SiteFooter() {
  return (
    <footer className="mt-0 border-t-[3px] border-black bg-black text-white">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 sm:py-14">
        <p
          className="select-none font-black uppercase leading-[0.82] tracking-[-0.06em] text-[#d9ff5b]"
          style={{ fontSize: "clamp(42px, 11.5vw, 170px)" }}
        >
          UNDO ANYTHING
        </p>

        <div className="mt-8 flex flex-col gap-4 border-t-[3px] border-white pt-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm">
          <div className="space-y-1 font-semibold text-white/90">
            <p>
              {TOOLS.length} single-purpose undo utilities. No login, no database, 8 MB max file size.
            </p>
            <p className="text-xs text-white/70">
              AI tools send input to Google Gemini via /api/undo. Browser tools keep files on your device.
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-2 font-bold" aria-label="Footer">
            <Link
              href="/#smart-drop"
              className="border-2 border-white px-3 py-1.5 hover:border-[#d9ff5b] hover:bg-[#d9ff5b] hover:text-black transition-colors"
            >
              Smart drop
            </Link>
            <Link
              href="/#all-tools"
              className="border-2 border-white px-3 py-1.5 hover:border-[#ff90e8] hover:bg-[#ff90e8] hover:text-black transition-colors"
            >
              All {TOOLS.length} tools
            </Link>
            <a
              href="https://woopicx.com"
              target="_blank"
              rel="noopener noreferrer"
              className="border-2 border-white px-3 py-1.5 hover:border-[#ffd23f] hover:bg-[#ffd23f] hover:text-black transition-colors"
            >
              3D icons by Woopicx
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
