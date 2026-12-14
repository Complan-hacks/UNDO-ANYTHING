import Link from "next/link";
import { ArrowRight, Undo2 } from "lucide-react";

export function SiteHeader() {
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
            All 40 Tools
          </Link>
          <Link
            href="/tools/unscan"
            className="border-[3px] border-transparent px-3.5 py-2 text-sm font-bold text-black hover:border-black hover:bg-[#ff90e8] transition-colors"
          >
            Browser-Only
          </Link>
        </nav>

        <Link
          href="/#smart-drop"
          className="nb-btn bg-[#d9ff5b] px-4 py-2.5 text-xs sm:text-sm text-black"
        >
          <span>Drop anything</span>
          <ArrowRight className="h-4 w-4" strokeWidth={2.75} />
        </Link>
      </div>
    </header>
  );
}
