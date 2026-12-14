import type { Metadata } from "next";
import { UnplayGame } from "@/components/UnplayGame";

export const metadata: Metadata = {
  title: "UNPLAY — 7-Level Paradox Puzzle Game | Undo Anything",
  description:
    "Play UNPLAY, a 7-level 2.5D isometric paradox puzzle game where pressing Ctrl+Z rewinds your Ghost—until the rules turn against you.",
};

export default function GamePage() {
  return <UnplayGame />;
}
