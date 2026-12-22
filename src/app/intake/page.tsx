import type { Metadata } from "next";
import { Intake } from "@/components/intake";

export const metadata: Metadata = { title: "Incoming" };
export default function Page() { return <Intake />; }
