import { describe, it, expect } from "vitest";
import {
  termsSchema,
  eventSchema,
  totals,
  sampleTerms,
  paymentMessage,
  exportRecord,
  type RecordCard,
  type WorkEvent,
} from "../lib/domain";
const event = (
  kind: "work" | "advance" | "payment",
  quantity: number,
  id = "1",
): WorkEvent => ({
  id,
  kind,
  quantity,
  date: "2026-11-28",
  note: "",
  recordedAt: "2026-11-28T10:00:00Z",
});
describe("money and work records", () => {
  it("does not count planned days as earned", () =>
    expect(totals(sampleTerms, [])).toEqual({
      worked: 0,
      planned: 5400,
      earned: 0,
      paid: 0,
      balance: 0,
    }));
  it("deducts advances once, including on payday", () =>
    expect(
      totals(sampleTerms, [
        event("work", 1),
        event("work", 1, "2"),
        event("advance", 500),
        event("payment", 1000),
      ]).balance,
    ).toBe(300));
  it("uses integer paise for fractional amounts", () =>
    expect(
      totals({ ...sampleTerms, dailyRate: 900.1 }, [
        event("work", 0.5),
        event("advance", 0.1),
      ]).balance,
    ).toBe(449.95));
  it("preserves an overpayment rather than hiding it", () =>
    expect(totals(sampleTerms, [event("advance", 500)]).balance).toBe(-500));
  it("rejects invalid and impossible event values", () => {
    for (const quantity of [-1, 0, Infinity, NaN, 100001])
      expect(
        eventSchema.safeParse({
          kind: "payment",
          quantity,
          date: "2026-11-28",
          note: "",
        }).success,
      ).toBe(false);
    expect(
      eventSchema.safeParse({
        kind: "work",
        quantity: 2,
        date: "2026-11-28",
        note: "",
      }).success,
    ).toBe(false);
    expect(
      eventSchema.safeParse({
        kind: "work",
        quantity: 1,
        date: "2026-02-31",
        note: "",
      }).success,
    ).toBe(false);
    expect(
      eventSchema.safeParse({
        kind: "work",
        quantity: 1,
        date: "2026-11-28",
        note: "",
      }).success,
    ).toBe(true);
  });
  it("rejects invented schema fields and out-of-range AI terms", () => {
    expect(
      termsSchema.safeParse({ ...sampleTerms, confirmed: true }).success,
    ).toBe(false);
    expect(
      termsSchema.safeParse({ ...sampleTerms, dailyRate: -900 }).success,
    ).toBe(false);
    expect(termsSchema.safeParse({ ...sampleTerms, days: 1.5 }).success).toBe(
      false,
    );
  });
  it("exports provenance and neutral payment wording", () => {
    const card: RecordCard = {
      id: "test",
      terms: sampleTerms,
      workerWords: "test",
      hirerWords: "",
      createdAt: "2026-11-28T10:00:00Z",
      source: "SAMPLE",
      status: "reviewed-draft",
      events: [event("work", 1), event("advance", 500)],
    };
    expect(paymentMessage(card)).toContain("₹400.00");
    expect(paymentMessage(card)).toContain("not yet been confirmed");
    expect(JSON.parse(exportRecord(card)).notice).toContain(
      "identities are not verified",
    );
  });
});
