import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  serverTimestamp,
  Timestamp,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-bolkarar",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });
});
beforeEach(async () => env.clearFirestore());
afterAll(async () => env.cleanup());
const token = "a".repeat(64);
const db = (who: string) =>
  env
    .authenticatedContext(who, { firebase: { sign_in_provider: "anonymous" } })
    .firestore();
const ref = (who: string) => doc(db(who), "bolkararAgreements/test");
const data = () => ({
  terms: {
    work: "Paint",
    dailyRate: 900,
    days: 6,
    hoursPerDay: 8,
    paymentDate: "2026-11-28",
    location: "Pune",
    questions: [],
  },
  workerWords: "Paint at 900 a day",
  hirerWords: "Agreed",
  source: "in_cloud",
  createdAt: serverTimestamp(),
  workerUid: "worker",
  workerPhone: "+919876543210",
  hirerPhone: "+919876543211",
  hirerUid: "",
  invitationToken: token,
  workerConfirmation: null,
  hirerConfirmation: null,
});
const acceptance = (uid: string) => ({
  uid,
  statement: "I reviewed and accept these terms",
  method: "voice",
  acceptedAt: serverTimestamp(),
});
const entry = () => ({
  kind: "work",
  quantity: 1,
  date: "2026-11-28",
  note: "Painted",
  authorUid: "worker",
  recordedAt: serverTimestamp(),
});
async function create() {
  const database = db("worker"),
    batch = writeBatch(database);
  batch.set(doc(database, "bolkararAgreements/test"), data());
  batch.set(doc(database, "bolkararInvitations", token), {
    agreementId: "test",
    workerUid: "worker",
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + 86400000),
    claimedUid: "",
    claimedPhone: "",
    claimedAt: null,
  });
  await batch.commit();
}
async function join(who = "hirer", phone = "+919876543211") {
  const database = db(who),
    batch = writeBatch(database);
  batch.update(doc(database, "bolkararAgreements/test"), { hirerUid: who });
  batch.update(doc(database, "bolkararInvitations", token), {
    claimedUid: who,
    claimedPhone: phone,
    claimedAt: serverTimestamp(),
  });
  await batch.commit();
}
describe("anonymous shared records", () => {
  it("requires a private invitation claim before access, and rejects reuse", async () => {
    await assertSucceeds(create());
    await assertFails(getDoc(ref("hirer")));
    await assertFails(join("hirer", "+919999999999"));
    await assertFails(join("worker"));
    await assertSucceeds(join());
    await assertSucceeds(getDoc(ref("hirer")));
    await assertFails(join("stranger"));
    await assertFails(getDoc(ref("stranger")));
    await assertFails(
      getDoc(
        doc(
          env.unauthenticatedContext().firestore(),
          "bolkararAgreements/test",
        ),
      ),
    );
    await assertFails(getDocs(collection(db("hirer"), "bolkararInvitations")));
  });
  it("allows participant queries but prevents unrestricted listing", async () => {
    await create();
    await join();
    await assertSucceeds(
      getDocs(
        query(
          collection(db("worker"), "bolkararAgreements"),
          where("workerUid", "==", "worker"),
        ),
      ),
    );
    await assertSucceeds(
      getDocs(
        query(
          collection(db("hirer"), "bolkararAgreements"),
          where("hirerUid", "==", "hirer"),
        ),
      ),
    );
    await assertFails(getDocs(collection(db("worker"), "bolkararAgreements")));
  });
  it("binds each acceptance to its role and keeps terms fixed", async () => {
    await create();
    await join();
    await assertFails(
      updateDoc(ref("worker"), { hirerConfirmation: acceptance("worker") }),
    );
    await assertFails(
      updateDoc(ref("hirer"), { workerConfirmation: acceptance("hirer") }),
    );
    await assertSucceeds(
      updateDoc(ref("worker"), { workerConfirmation: acceptance("worker") }),
    );
    await assertSucceeds(
      updateDoc(ref("hirer"), { hirerConfirmation: acceptance("hirer") }),
    );
    await assertFails(updateDoc(ref("worker"), { workerConfirmation: null }));
    await assertFails(updateDoc(ref("worker"), { "terms.dailyRate": 1000 }));
    await assertFails(
      updateDoc(ref("worker"), { hirerPhone: "+919999999999" }),
    );
  });
  it("rejects direct membership changes and expired invitation claims", async () => {
    await create();
    await assertFails(updateDoc(ref("hirer"), { hirerUid: "hirer" }));
    await env.withSecurityRulesDisabled(async (context) => {
      await updateDoc(doc(context.firestore(), "bolkararInvitations", token), {
        expiresAt: Timestamp.fromMillis(0),
      });
    });
    await assertFails(join());
  });
  it("keeps entries append-only and blocks duplicate dates and forged authors", async () => {
    await create();
    await join();
    const event = doc(
      db("worker"),
      "bolkararAgreements/test/entries/work-2026-11-28",
    );
    await assertSucceeds(setDoc(event, entry()));
    await assertFails(setDoc(event, entry()));
    await assertFails(
      setDoc(
        doc(db("worker"), "bolkararAgreements/test/entries/random"),
        entry(),
      ),
    );
    await assertFails(
      setDoc(doc(db("hirer"), "bolkararAgreements/test/entries/payment"), {
        ...entry(),
        kind: "payment",
        quantity: 500,
      }),
    );
    await assertSucceeds(
      getDocs(collection(db("hirer"), "bolkararAgreements/test/entries")),
    );
    await assertFails(
      getDocs(collection(db("stranger"), "bolkararAgreements/test/entries")),
    );
    await assertFails(
      setDoc(doc(db("worker"), "unrelated/test"), { anything: true }),
    );
  });
});
