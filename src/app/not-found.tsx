import Link from "next/link";
export default function NotFound() {
  return <div className="card px-6 py-16 text-center"><h1 className="text-xl">This page does not exist</h1><p className="mt-1 text-ink-2">Check the address, or start again from the dashboard.</p><Link href="/" className="btn btn-primary mt-5">Go to the dashboard</Link></div>;
}
