import type { Metadata } from "next";
import { Suspense } from "react";
import { EnquiryList } from "@/components/enquiry-list";

export const metadata: Metadata = { title: "Enquiries" };
export default function Page() { return <Suspense><EnquiryList /></Suspense>; }
