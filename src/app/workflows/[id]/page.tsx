import type { Metadata } from "next";
import { Walkthrough } from "@/components/workflow/walkthrough";

export const metadata: Metadata = { title: "Workflow walkthrough" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Walkthrough id={(await params).id} />; }
