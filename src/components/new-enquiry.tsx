"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { CATEGORIES, CHANNELS, PRIORITIES, REQUIRED, SPECS, SPEC_ORDER, TEAM } from "@/lib/catalog";
import { useStore, type NewTicket } from "@/lib/store";
import type { Category, SpecKey, Specs } from "@/lib/types";
import { Field, Modal, Pick } from "./ui";

export function SpecFields({ category, specs, onChange }: { category: Category; specs: Specs; onChange: (s: Specs) => void }) {
  const keys: SpecKey[] = SPEC_ORDER.filter((k) => category === "order" || k !== "orderRef");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {keys.map((k) => (
        <Field key={k} label={`${SPECS[k]}${REQUIRED[category].includes(k) ? " (needed)" : ""}`}>
          {(p) => <input {...p} className="input" value={specs[k] ?? ""} onChange={(e) => onChange({ ...specs, [k]: e.target.value })} />}
        </Field>
      ))}
    </div>
  );
}

export const cleanSpecs = (s: Specs): Specs => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v?.trim()]).filter(([, v]) => v));

export function NewEnquiry({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const customers = useStore((s) => s.customers);
  const createTicket = useStore((s) => s.createTicket);
  const addCustomer = useStore((s) => s.addCustomer);
  const [f, setF] = useState<NewTicket>({ title: "", customerId: "", channel: "phone", category: "quote", priority: "normal", ownerId: useStore.getState().userId, specs: {}, message: "" });
  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const put = (patch: Partial<NewTicket>) => setF((v) => ({ ...v, ...patch }));
  const isNew = f.customerId === "new";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!f.customerId) next.customer = "Choose a customer or add a new one.";
    if (isNew && !company.trim()) next.company = "Enter the company name.";
    if (isNew && !contact.trim()) next.contact = "Enter a contact name.";
    if (!f.title.trim()) next.title = "Enter a short title.";
    if (!f.message.trim()) next.message = "Describe what the customer asked for.";
    setErrors(next);
    if (Object.keys(next).length) return;
    const customerId = isNew ? addCustomer(company.trim(), contact.trim()) : f.customerId;
    const id = createTicket({ ...f, customerId, title: f.title.trim(), message: f.message.trim(), specs: cleanSpecs(f.specs) });
    toast.success(`${id} created`);
    onClose();
    router.push(`/enquiries/${id}`);
  };

  return (
    <Modal open wide onClose={onClose} title="New enquiry" note="Use this for a call, visit or message you are recording by hand.">
      <form noValidate onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer" error={errors.customer}>{(p) => <Pick {...p} value={f.customerId} onChange={(customerId) => put({ customerId })} options={[["", "Choose a customer"], ["new", "Add a new customer"], ...customers.map((c): [string, string] => [c.id, c.company])]} />}</Field>
          <Field label="Received by">{(p) => <Pick {...p} value={f.channel} onChange={(channel) => put({ channel })} options={CHANNELS} />}</Field>
          {isNew && <>
            <Field label="Company" error={errors.company}>{(p) => <input {...p} className="input" value={company} onChange={(e) => setCompany(e.target.value)} />}</Field>
            <Field label="Contact name" error={errors.contact}>{(p) => <input {...p} className="input" value={contact} onChange={(e) => setContact(e.target.value)} />}</Field>
          </>}
          <Field label="Title" error={errors.title}>{(p) => <input {...p} className="input" placeholder="For example, navy twill for uniforms" value={f.title} onChange={(e) => put({ title: e.target.value })} />}</Field>
          <Field label="Enquiry type">{(p) => <Pick {...p} value={f.category} onChange={(category) => put({ category })} options={CATEGORIES} />}</Field>
          <Field label="Priority">{(p) => <Pick {...p} value={f.priority} onChange={(priority) => put({ priority })} options={PRIORITIES} />}</Field>
          <Field label="Owner">{(p) => <Pick {...p} value={f.ownerId ?? ""} onChange={(v) => put({ ownerId: v || null })} options={[["", "Decide later"], ...TEAM.map((t): [string, string] => [t.id, t.name])]} />}</Field>
        </div>
        <Field label="What the customer asked for" error={errors.message}>{(p) => <textarea {...p} rows={3} className="input" value={f.message} onChange={(e) => put({ message: e.target.value })} />}</Field>
        <details className="rounded-lg border border-line p-3" open={f.category === "order"}>
          <summary className="text-sm font-semibold">Fabric and order details</summary>
          <p className="mt-1 mb-3 text-sm text-ink-2">Leave anything unknown empty. The system will suggest asking for it.</p>
          <SpecFields category={f.category} specs={f.specs} onChange={(specs) => put({ specs })} />
        </details>
        <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary">Create enquiry</button></div>
      </form>
    </Modal>
  );
}
