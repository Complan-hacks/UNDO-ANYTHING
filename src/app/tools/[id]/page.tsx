import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TOOLS, getToolById } from "@/config/tools";
import { ToolRunner } from "@/components/ToolRunner";

export function generateStaticParams() {
  return TOOLS.map((tool) => ({ id: tool.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const tool = getToolById(id);
  if (!tool) {
    return { title: "Tool not found — Undo Anything" };
  }
  return {
    title: `${tool.name} — Undo Anything`,
    description: tool.description,
  };
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tool = getToolById(id);
  if (!tool) {
    notFound();
  }
  return <ToolRunner tool={tool} />;
}
