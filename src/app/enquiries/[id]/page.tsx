import type { Metadata } from "next";
import { EnquiryDetail } from "@/components/enquiry-detail";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: (await params).id }; }
export default async function Page({ params }: Props) { return <EnquiryDetail id={(await params).id} />; }
