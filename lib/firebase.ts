import { initializeApp, getApps } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from "firebase/app-check";
import { getAuth, signInAnonymously } from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  query,
  where,
  limit,
  onSnapshot,
  Timestamp,
  writeBatch,
} from "firebase/firestore";
import {
  getRemoteConfig,
  fetchAndActivate,
  getString,
} from "firebase/remote-config";
import {
  termsSchema,
  eventSchema,
  type RecordCard,
  type WorkEvent,
  type Acceptance,
} from "./domain";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
};
export const firebaseConfigured = Boolean(
  config.apiKey && config.appId && config.projectId,
);
let appCheckReady = false;
export function firebaseApp() {
  if (!firebaseConfigured)
    throw new Error("Firebase configuration is missing. See README setup.");
  const app =
    getApps().find((a) => a.name === "bolkarar") ??
    initializeApp(config, "bolkarar");
  if (!appCheckReady) {
    const localDebug =
      process.env.NODE_ENV === "development" &&
      process.env.NEXT_PUBLIC_APPCHECK_DEBUG === "true" &&
      ["localhost", "127.0.0.1"].includes(location.hostname);
    const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY;
    if (!localDebug && !siteKey)
      throw new Error(
        "App Check needs a reCAPTCHA Enterprise site key. Local developers can enable the debug provider in .env.local.",
      );
    if (localDebug)
      (
        self as typeof self & {
          FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
        }
      ).FIREBASE_APPCHECK_DEBUG_TOKEN =
        process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN || true;
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey || "local-debug"),
      isTokenAutoRefreshEnabled: true,
    });
    appCheckReady = true;
  }
  return app;
}
export async function cloudModelName() {
  const rc = getRemoteConfig(firebaseApp());
  rc.defaultConfig = { bolkarar_cloud_model: "gemini-3.5-flash-lite" };
  rc.settings.fetchTimeoutMillis = 4000;
  rc.settings.minimumFetchIntervalMillis = 3600000;
  try {
    await fetchAndActivate(rc);
  } catch {
    /* Packaged default keeps the app usable. */
  }
  return getString(rc, "bolkarar_cloud_model") || "gemini-3.5-flash-lite";
}
export const cloudStorageEnabled =
  process.env.NEXT_PUBLIC_FIRESTORE_ENABLED === "true";
export function accountAuth() {
  return getAuth(firebaseApp());
}
let sessionPromise: Promise<import("firebase/auth").User> | null = null;
export async function anonymousSession() {
  if (sessionPromise) return sessionPromise;
  sessionPromise = (async () => {
    const auth = accountAuth();
    await auth.authStateReady();
    return auth.currentUser ?? (await signInAnonymously(auth)).user;
  })();
  try {
    return await sessionPromise;
  } finally {
    sessionPromise = null;
  }
}
const db = () => getFirestore(firebaseApp());
const recordRef = (id: string) => doc(db(), "bolkararAgreements", id);
const iso = (v: Timestamp | null | undefined) =>
  v?.toDate().toISOString() ?? "";
function acceptance(v: Record<string, unknown> | null): Acceptance | null {
  return v
    ? {
        uid: String(v.uid),
        statement: String(v.statement),
        method: v.method === "voice" ? "voice" : "typed",
        acceptedAt: iso(v.acceptedAt as Timestamp),
      }
    : null;
}
function decode(id: string, data: Record<string, unknown>): RecordCard {
  const workerConfirmation = acceptance(
    data.workerConfirmation as Record<string, unknown> | null,
  );
  const hirerConfirmation = acceptance(
    data.hirerConfirmation as Record<string, unknown> | null,
  );
  return {
    id,
    terms: termsSchema.parse(data.terms),
    workerWords: String(data.workerWords),
    hirerWords: String(data.hirerWords),
    source: String(data.source),
    createdAt: iso(data.createdAt as Timestamp),
    workerUid: String(data.workerUid),
    hirerUid: String(data.hirerUid),
    invitationToken: String(data.invitationToken),
    workerPhone: String(data.workerPhone),
    hirerPhone: String(data.hirerPhone),
    workerConfirmation,
    hirerConfirmation,
    status:
      workerConfirmation && hirerConfirmation
        ? "confirmed"
        : "awaiting-confirmation",
    events: [],
  };
}
function decodeEntry(id: string, data: Record<string, unknown>): WorkEvent {
  return {
    ...eventSchema.parse({
      kind: data.kind,
      quantity: data.quantity,
      date: data.date,
      note: data.note,
    }),
    id,
    recordedAt: iso(data.recordedAt as Timestamp),
    authorUid: String(data.authorUid),
  };
}
export async function saveCloudRecord(
  card: RecordCard,
  workerPhone: string,
  hirerPhone: string,
) {
  const user = await anonymousSession();
  if (![workerPhone, hirerPhone].every((p) => /^\+[1-9]\d{7,14}$/.test(p)))
    throw new Error(
      "Enter both contact numbers with country codes, for example +919876543210.",
    );
  if (workerPhone === hirerPhone)
    throw new Error("Use different contact numbers for the worker and hirer.");
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const batch = writeBatch(db());
  batch.set(recordRef(card.id), {
    terms: termsSchema.parse(card.terms),
    workerWords: card.workerWords,
    hirerWords: card.hirerWords,
    source: card.source,
    createdAt: serverTimestamp(),
    workerUid: user.uid,
    workerPhone,
    hirerPhone,
    hirerUid: "",
    invitationToken: token,
    workerConfirmation: null,
    hirerConfirmation: null,
  });
  batch.set(doc(db(), "bolkararInvitations", token), {
    agreementId: card.id,
    workerUid: user.uid,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000),
    claimedUid: "",
    claimedPhone: "",
    claimedAt: null,
  });
  await batch.commit();
  return loadCloudRecord(card.id);
}
export async function joinInvitation(token: string, phone: string) {
  if (!/^[a-f0-9]{64}$/.test(token))
    throw new Error("This invitation link is invalid.");
  const user = await anonymousSession();
  const invitation = doc(db(), "bolkararInvitations", token);
  const snap = await getDoc(invitation);
  if (!snap.exists()) throw new Error("Invitation not found.");
  const data = snap.data();
  if (data.workerUid === user.uid)
    throw new Error(
      "This is the worker’s browser account. Ask the hirer to open the link on their own device or separate browser profile.",
    );
  if (data.claimedUid === user.uid) return loadCloudRecord(data.agreementId);
  if (data.claimedUid)
    throw new Error(
      "This invitation has already been used by another browser account.",
    );
  if (data.expiresAt.toMillis() <= Date.now())
    throw new Error(
      "This invitation has expired. Ask the worker to create a new agreement.",
    );
  const batch = writeBatch(db());
  batch.update(invitation, {
    claimedUid: user.uid,
    claimedPhone: phone.replace(/[\s()-]/g, ""),
    claimedAt: serverTimestamp(),
  });
  batch.update(recordRef(data.agreementId), { hirerUid: user.uid });
  try {
    await batch.commit();
  } catch (e) {
    if ((e as { code?: string }).code === "permission-denied")
      throw new Error(
        "Unable to join. Check that your contact number matches the number the worker entered, and that the link has not expired or been used.",
      );
    throw e;
  }
  return loadCloudRecord(data.agreementId);
}
export async function loadCloudRecord(id: string): Promise<RecordCard> {
  await anonymousSession();
  const snapshot = await getDoc(recordRef(id));
  if (!snapshot.exists())
    throw new Error(
      "Agreement not found or not available to this browser account.",
    );
  const card = decode(id, snapshot.data());
  const entries = await getDocs(collection(recordRef(id), "entries"));
  card.events = entries.docs.map((d) => decodeEntry(d.id, d.data()));
  return card;
}
export async function loadCloudRecords(): Promise<RecordCard[]> {
  const user = await anonymousSession();
  const coll = collection(db(), "bolkararAgreements");
  const snapshots = await Promise.all([
    getDocs(query(coll, where("workerUid", "==", user.uid), limit(50))),
    getDocs(query(coll, where("hirerUid", "==", user.uid), limit(50))),
  ]);
  const cards = new Map<string, RecordCard>();
  for (const snapshot of snapshots)
    for (const d of snapshot.docs) cards.set(d.id, decode(d.id, d.data()));
  return [...cards.values()].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}
export function watchCloudRecord(
  id: string,
  changed: (card: RecordCard) => void,
  failed: (error: Error) => void,
) {
  let current: RecordCard | null = null;
  let events: WorkEvent[] = [];
  const emit = () => {
    if (current) changed({ ...current, events });
  };
  const stopRecord = onSnapshot(
    recordRef(id),
    (snapshot) => {
      if (snapshot.metadata.hasPendingWrites) return;
      if (!snapshot.exists()) {
        failed(new Error("Agreement no longer available."));
        return;
      }
      try {
        current = decode(id, snapshot.data());
        emit();
      } catch (e) {
        failed(e as Error);
      }
    },
    failed,
  );
  const stopEvents = onSnapshot(
    collection(recordRef(id), "entries"),
    (snapshot) => {
      if (snapshot.metadata.hasPendingWrites) return;
      try {
        events = snapshot.docs.map((d) => decodeEntry(d.id, d.data()));
        emit();
      } catch (e) {
        failed(e as Error);
      }
    },
    failed,
  );
  return () => {
    stopRecord();
    stopEvents();
  };
}
export async function saveCloudEvent(id: string, entry: WorkEvent) {
  const user = await anonymousSession();
  const data = eventSchema.parse({
    kind: entry.kind,
    quantity: entry.quantity,
    date: entry.date,
    note: entry.note,
  });
  const eventId = entry.kind === "work" ? `work-${entry.date}` : entry.id;
  await setDoc(doc(recordRef(id), "entries", eventId), {
    ...data,
    authorUid: user.uid,
    recordedAt: serverTimestamp(),
  });
}
export async function confirmCloudRecord(
  card: RecordCard,
  statement: string,
  method: "voice" | "typed",
) {
  const user = await anonymousSession();
  if (statement.trim().length < 3 || statement.length > 500)
    throw new Error("Speak or type your confirmation, up to 500 characters.");
  const role =
    user.uid === card.workerUid ? "workerConfirmation" : "hirerConfirmation";
  await updateDoc(recordRef(card.id), {
    [role]: {
      uid: user.uid,
      statement: statement.trim(),
      method,
      acceptedAt: serverTimestamp(),
    },
  });
}
