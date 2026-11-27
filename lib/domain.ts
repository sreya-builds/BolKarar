import { z } from "zod";

export const termsSchema = z
  .object({
    work: z.string().max(200),
    dailyRate: z.number().finite().min(0).max(100000),
    days: z.number().int().min(0).max(365),
    hoursPerDay: z.number().finite().min(0).max(24),
    paymentDate: z.string().max(100),
    location: z.string().max(200),
    questions: z.array(z.string().max(250)).max(8),
  })
  .strict();
export type Terms = z.infer<typeof termsSchema>;
export const eventSchema = z
  .object({
    kind: z.enum(["work", "advance", "payment"]),
    quantity: z.number().finite().positive().max(100000),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine(
        (v) =>
          !Number.isNaN(Date.parse(v)) &&
          new Date(v).toISOString().slice(0, 10) === v,
        "Use a valid calendar date",
      ),
    note: z.string().max(300),
  })
  .strict()
  .refine(
    (e) => e.kind !== "work" || e.quantity <= 1,
    "Record up to one agreed day per entry",
  );
export type WorkEvent = z.infer<typeof eventSchema> & {
  id: string;
  recordedAt: string;
  authorUid?: string;
};
export type Acceptance = {
  uid: string;
  statement: string;
  method: "voice" | "typed";
  acceptedAt: string;
};
export type RecordCard = {
  id: string;
  terms: Terms;
  workerWords: string;
  hirerWords: string;
  createdAt: string;
  source: string;
  status: "reviewed-draft" | "awaiting-confirmation" | "confirmed";
  workerUid?: string;
  hirerUid?: string;
  invitationToken?: string;
  workerPhone?: string;
  hirerPhone?: string;
  workerConfirmation?: Acceptance | null;
  hirerConfirmation?: Acceptance | null;
  events: WorkEvent[];
};
export const sampleTerms: Terms = {
  work: "Paint the house",
  dailyRate: 900,
  days: 6,
  hoursPerDay: 8,
  paymentDate: "Saturday — confirm the calendar date",
  location: "",
  questions: ["Which Saturday is payday?", "What is the work address?"],
};
export const money = (rupees: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(rupees);
export function totals(terms: Terms, events: WorkEvent[]) {
  const ratePaise = Math.round(terms.dailyRate * 100);
  const worked = events
    .filter((e) => e.kind === "work")
    .reduce((n, e) => n + e.quantity, 0);
  const earnedPaise = Math.round(worked * ratePaise);
  const paidPaise = events
    .filter((e) => e.kind !== "work")
    .reduce((n, e) => n + Math.round(e.quantity * 100), 0);
  return {
    worked,
    planned: (ratePaise * terms.days) / 100,
    earned: earnedPaise / 100,
    paid: paidPaise / 100,
    balance: (earnedPaise - paidPaise) / 100,
  };
}
export function summary(t: Terms, hindi = false, confirmed = false) {
  return hindi
    ? `${t.work}। दर ${t.dailyRate} रुपये प्रति दिन। कुल ${t.days} दिन, हर दिन ${t.hoursPerDay || "तय करना बाकी"} घंटे। भुगतान: ${t.paymentDate || "तय करना बाकी"}। जगह: ${t.location || "तय करना बाकी"}। ${confirmed ? "दोनों ने शर्तों की पुष्टि की है।" : "दोनों की पुष्टि अभी पूरी नहीं हुई है।"}`
    : `${t.work || "Work not specified"}. ₹${t.dailyRate} per day for ${t.days} days, ${t.hoursPerDay || "unspecified"} hours per day. Payment: ${t.paymentDate || "not specified"}. Location: ${t.location || "not specified"}. ${confirmed ? "Both people have confirmed these terms." : "Confirmation by both people is still needed."}`;
}
export function paymentMessage(card: RecordCard) {
  const t = totals(card.terms, card.events);
  return `Hello, my BolKarar work record lists ${t.worked} day(s) at ${money(card.terms.dailyRate)} per day, totaling ${money(t.earned)}. I have recorded ${money(t.paid)} received. ${t.balance >= 0 ? `The remaining balance in my record is ${money(t.balance)}.` : `My record shows ${money(-t.balance)} received above recorded earnings.`} Could we check these entries together and confirm any correction? ${card.status === "confirmed" ? "Both people confirmed the agreement terms; ledger entries remain individual reports." : "The agreement has not yet been confirmed by both people."}`;
}
export function exportRecord(card: RecordCard) {
  const { invitationToken: _privateInvitation, ...shareable } = card;
  void _privateInvitation;
  return JSON.stringify(
    {
      product: "BolKarar",
      version: 1,
      notice:
        "Confirmations are statements from separate browser accounts. Contact phone numbers and identities are not verified. Ledger entries are individual reports. Cloud records use server timestamps; sample timestamps come from the device. Not a legal certification.",
      exportedAt: new Date().toISOString(),
      ...shareable,
      totals: totals(card.terms, card.events),
    },
    null,
    2,
  );
}
