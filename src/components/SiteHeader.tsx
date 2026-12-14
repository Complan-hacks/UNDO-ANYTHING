"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Undo2 } from "lucide-react";

export function SiteHeader() {
  const pathname = usePathname();
  const onGame = pathname === "/game";

  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-black bg-white">
      <div className="mx-auto flex h-[74px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-3 text-xl font-black tracking-[-0.04em] text-black"
        >
          <span className="inline-grid h-10 w-10 -rotate-6 place-items-center border-[3px] border-black bg-[#ff90e8] shadow-[3px_3px_0_#000]">
            <Undo2 className="h-5 w-5 text-black" strokeWidth={2.75} />
          </span>
          <span>undo anything</span>
        </Link>

        <nav className="hidden items-center gap-1.5 md:flex" aria-label="Main">
          <Link
            href="/#smart-drop"
            className="border-[3px] border-transparent px-3.5 py-2 text-sm font-bold text-black hover:border-black hover:bg-[#d9ff5b] transition-colors"
          >
            Smart Drop
          </Link>
          <Link
            href="/#all-tools"
            className="border-[3px] border-transparent px-3.5 py-2 text-sm font-bold text-black hover:border-black hover:bg-[#d9ff5b] transition-colors"
          >
            All Tools
          </Link>
          <Link
            href="/tools/unscan"
            className="border-[3px] border-transparent px-3.5 py-2 text-sm font-bold text-black hover:border-black hover:bg-[#ff90e8] transition-colors"
          >
            Browser-Only
          </Link>
          <Link
            href="/game"
            className={`group inline-flex items-center gap-2 border-[3px] px-3.5 py-2 text-sm font-bold text-black transition-colors ${
              onGame
                ? "border-black bg-[#ffe600]"
                : "border-transparent hover:border-black hover:bg-[#ffe600]"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/game/unplay-icon.png"
              alt=""
              className="h-4 w-4 rounded-[2px] border border-black object-cover"
            />
            <span>Game</span>
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#ff3b1d] opacity-0 transition-opacity group-hover:opacity-100"
              aria-hidden="true"
            />
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/game"
            className={`inline-flex md:hidden items-center gap-1.5 border-[3px] border-black px-2.5 py-2 text-xs font-black uppercase text-black shadow-[3px_3px_0_#000] ${
              onGame ? "bg-[#ffe600]" : "bg-white"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/game/unplay-icon.png"
              alt=""
              className="h-3.5 w-3.5 object-cover"
            />
            <span>Game</span>
          </Link>

          <Link
            href="/#smart-drop"
            className="nb-btn bg-[#d9ff5b] px-4 py-2.5 text-xs sm:text-sm text-black"
          >
            <span>Drop anything</span>
            <ArrowRight className="h-4 w-4" strokeWidth={2.75} />
          </Link>
        </div>
      </div>
    </header>
  );
}
