import type { Metadata } from "next";
import { Builder } from "@/components/builder/builder";

export const metadata: Metadata = { title: "Workflow builder" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Builder id={(await params).id} />; }
