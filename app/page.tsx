"use client";
import { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  Volume2,
  ArrowRight,
  Download,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  IndianRupee,
  FileText,
  Play,
  Languages,
  ShieldCheck,
  Plus,
  MessageCircle,
  UserRound,
  ClipboardList,
  Sparkles,
  House,
} from "lucide-react";
import {
  createExtractor,
  extractTerms,
  refreshModelConfig,
  createLedgerExtractor,
  extractLedger,
} from "../lib/ai";
import {
  cloudStorageEnabled,
  loadCloudRecords,
  saveCloudRecord,
  saveCloudEvent,
  watchCloudRecord,
  loadCloudRecord,
  accountAuth,
  anonymousSession,
} from "../lib/firebase";
import {
  eventSchema,
  termsSchema,
  exportRecord,
  money,
  paymentMessage,
  sampleTerms,
  summary,
  totals,
  type RecordCard,
  type Terms,
} from "../lib/domain";
import { onAuthStateChanged, type User } from "firebase/auth";
import CloudAccount from "../components/CloudAccount";
import { listen, speak } from "../lib/speech";

const today = () => new Date().toLocaleDateString("en-CA");
const sampleWords =
  "I will paint this house for ₹900 a day for six days, eight hours a day. Payment on Saturday.";
export default function Home() {
  const [view, setView] = useState<"capture" | "review" | "ledger" | "payday">(
    "capture",
  );
  const [user, setUser] = useState<User | null>(null);
  const [workerPhone, setWorkerPhone] = useState("+91");
  const [invitation, setInvitation] = useState("");
  const [hirerPhone, setHirerPhone] = useState("+91");
  const [ledgerWords, setLedgerWords] = useState("");
  const [entryReviewed, setEntryReviewed] = useState(false);
  const [entrySource, setEntrySource] = useState("");
  const [entryOpen, setEntryOpen] = useState(false);
  const [transcriptsOpen, setTranscriptsOpen] = useState(false);
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [workerWords, setWorkerWords] = useState("");
  const [hirerWords, setHirerWords] = useState("");
  const [speaker, setSpeaker] = useState<"worker" | "hirer">("worker");
  const [allowSpeech, setAllowSpeech] = useState(false);
  const [allowCloud, setAllowCloud] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [terms, setTerms] = useState<Terms | null>(null);
  const [source, setSource] = useState("");
  const [demo, setDemo] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [card, setCard] = useState<RecordCard | null>(null);
  const [records, setRecords] = useState<RecordCard[]>([]);
  const [kind, setKind] = useState<"work" | "advance" | "payment">("work");
  const [quantity, setQuantity] = useState("1");
  const [eventDate, setEventDate] = useState("");
  const [note, setNote] = useState("");
  const [reminder, setReminder] = useState("");
  const recognition = useRef<ReturnType<typeof listen> | null>(null);
  const lock = useRef(false);
  const previousUid = useRef<string | null>(null);
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  const hi = language === "hi";
  useEffect(() => {
    return () => {
      recognition.current?.abort();
      if ("speechSynthesis" in window) speechSynthesis.cancel();
    };
  }, []);
  useEffect(() => {
    if (!cloudStorageEnabled) return;
    void anonymousSession().catch((e) => setError((e as Error).message));
    return onAuthStateChanged(accountAuth(), (nextUser) => {
      if (previousUid.current && previousUid.current !== nextUser?.uid) {
        recognition.current?.abort();
        setRecording(false);
        setRecords([]);
        setCard(null);
        setTerms(null);
        setView("capture");
        setWorkerWords("");
        setHirerWords("");
        setDemo(false);
      }
      previousUid.current = nextUser?.uid ?? null;
      setUser(nextUser);
    });
  }, []);
  useEffect(() => {
    if (!user) return;
    let active = true;
    void (async () => {
      try {
        const saved = await loadCloudRecords();
        if (!active) return;
        setRecords(saved);
        const token = new URLSearchParams(location.hash.slice(1)).get("invite");
        if (token) {
          setInvitation(token);
          return;
        }
        const id = new URLSearchParams(location.search).get("agreement");
        if (id && /^[a-zA-Z0-9-]{1,80}$/.test(id)) {
          const invited = await loadCloudRecord(id);
          if (!active) return;
          setCard(invited);
          setTerms(invited.terms);
          setSource(invited.source);
          setDemo(false);
          setView("ledger");
        }
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);
  useEffect(() => {
    if (!card?.workerUid || demo || !user) return;
    return watchCloudRecord(
      card.id,
      (next) => {
        setCard(next);
        setReminder("");
      },
      (e) => setError(e.message),
    );
  }, [card?.id, card?.workerUid, demo, user]);
  useEffect(() => {
    const changed = () =>
      setInvitation(
        new URLSearchParams(location.hash.slice(1)).get("invite") ?? "",
      );
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  function clearFeedback() {
    setError("");
    setMessage("");
  }
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    clearFeedback();
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function invalidate() {
    setTerms(null);
    setReviewed(false);
    setSource("");
    setDemo(false);
  }
  function startVoice() {
    clearFeedback();
    if (recording) {
      recognition.current?.stop();
      return;
    }
    if (!allowSpeech) {
      setError(
        "Please allow browser speech processing below before using the microphone.",
      );
      return;
    }
    try {
      recognition.current = listen(
        locale,
        (text) => {
          if (speaker === "worker")
            setWorkerWords((v) => `${v} ${text}`.trim().slice(0, 4000));
          else setHirerWords((v) => `${v} ${text}`.trim().slice(0, 4000));
          invalidate();
        },
        () => setRecording(false),
        setError,
      );
      setRecording(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function useSample() {
    clearFeedback();
    setWorkerWords(sampleWords);
    setHirerWords(
      "Yes, ₹900 a day for six days and eight hours each day. I will pay on Saturday.",
    );
    setView("review");
    setTerms({ ...sampleTerms });
    setSource("SAMPLE — no AI request");
    setDemo(true);
    setReviewed(false);
    setCard(null);
    setReminder("");
    setMessage(
      "Sample loaded. This is a fixed example, not an AI response. Edit the missing details or try the real AI button.",
    );
  }
  function analyze() {
    // Create and initialize within the actual click handler, before remote config fetch.
    void run(async () => {
      setTerms(null);
      setSource("");
      setReviewed(false);
      setDemo(false);
      const model = createExtractor(allowCloud, language);
      const initialization = model.initializeDeviceModel((progress) =>
        setMessage(`Preparing on-device model: ${Math.round(progress * 100)}%`),
      );
      if (allowCloud) {
        void initialization.catch(() => {});
      } else await initialization;
      setMessage("Reading the two versions. Nothing is saved yet.");
      const result = await extractTerms(
        model,
        workerWords,
        hirerWords,
        language,
      );
      setView("review");
      setTerms(result.terms);
      setSource(result.source);
      setMessage(
        "Review every term. Add answers to the transcript and extract again if needed.",
      );
      void refreshModelConfig().catch(() => {});
    });
  }
  function editTerm<K extends keyof Terms>(key: K, value: Terms[K]) {
    setTerms((t) => (t ? { ...t, [key]: value } : t));
    setReviewed(false);
  }
  function saveDraft() {
    void run(async () => {
      if (
        !terms ||
        !reviewed ||
        !terms.work.trim() ||
        terms.dailyRate <= 0 ||
        terms.days < 1 ||
        terms.hoursPerDay <= 0 ||
        !terms.location.trim() ||
        !/^\d{4}-\d{2}-\d{2}$/.test(terms.paymentDate) ||
        Number.isNaN(Date.parse(terms.paymentDate)) ||
        new Date(terms.paymentDate).toISOString().slice(0, 10) !==
          terms.paymentDate
      )
        throw new Error(
          "Please review the work, positive rate, days, hours, work location, and an exact payment date (YYYY-MM-DD).",
        );
      const validated = termsSchema.parse(terms);
      const draft: RecordCard = {
        id: crypto.randomUUID(),
        terms: { ...validated, questions: [] },
        workerWords,
        hirerWords,
        source,
        createdAt: new Date().toISOString(),
        status: "reviewed-draft",
        events: [],
      };
      const saved = demo
        ? draft
        : await saveCloudRecord(
            draft,
            workerPhone.replace(/[\s()-]/g, ""),
            hirerPhone.replace(/[\s()-]/g, ""),
          );
      setCard(saved);
      if (!demo)
        history.replaceState(
          null,
          "",
          `/?agreement=${encodeURIComponent(saved.id)}`,
        );
      if (!demo) setRecords(await loadCloudRecords());
      setView("ledger");
      setEventDate(today());
      setReminder("");
      setMessage(
        demo
          ? "Sample draft saved for this page session only. Reloading clears it."
          : "Agreement saved. Confirm your terms below, then copy the invitation for the hirer.",
      );
    });
  }
  function addEntry() {
    void run(async () => {
      if (!card || !entryReviewed) return;
      const parsed = eventSchema.safeParse({
        kind,
        quantity: Number(quantity),
        date: eventDate,
        note,
      });
      if (!parsed.success)
        throw new Error(parsed.error.issues.map((e) => e.message).join(". "));
      if (
        parsed.data.kind === "work" &&
        card.events.some((e) => e.kind === "work" && e.date === eventDate)
      )
        throw new Error(
          "This date already has a work entry. Only one work entry per date is allowed.",
        );
      const next: RecordCard = {
        ...card,
        events: [
          ...card.events,
          {
            ...parsed.data,
            id: crypto.randomUUID(),
            recordedAt: new Date().toISOString(),
          },
        ],
      };
      if (!demo) {
        await saveCloudEvent(card.id, next.events[next.events.length - 1]);
        setCard(await loadCloudRecord(card.id));
      } else setCard(next);
      setEntryOpen(false);
      setReminder("");
      setNote("");
      setMessage(
        demo
          ? "Sample ledger updated for this page session."
          : "Ledger entry saved. It is recorded as your report, not the other person’s acknowledgement.",
      );
    });
  }
  function download() {
    if (!card) return;
    const url = URL.createObjectURL(
      new Blob([exportRecord(card)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `bolkarar-${card.id}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function newAgreement() {
    history.replaceState(null, "", "/");
    setInvitation("");
    recognition.current?.abort();
    setRecording(false);
    setCard(null);
    setTerms(null);
    setWorkerWords("");
    setHirerWords("");
    setReviewed(false);
    setDemo(false);
    setSource("");
    setReminder("");
    setEntryOpen(false);
    setView("capture");
    clearFeedback();
  }
  function openSampleWorkspace() {
    history.replaceState(null, "", "/");
    setInvitation("");
    const sample: RecordCard = {
      id: "sample-bk-8492",
      terms: {
        ...sampleTerms,
        work: "House Painting",
        paymentDate: "2026-11-28",
        location: "Sample house, Pune",
        questions: [],
      },
      workerWords: sampleWords,
      hirerWords:
        "₹900 per day, six days, eight hours a day. Payment on Saturday.",
      createdAt: "2026-11-23T03:30:00Z",
      source: "SAMPLE",
      status: "reviewed-draft",
      events: [
        ...[23, 24, 25, 26].map((day) => ({
          id: `work-${day}`,
          kind: "work" as const,
          quantity: 1,
          date: `2026-11-${day}`,
          note: "Painted the house",
          recordedAt: `2026-11-${day}T12:30:00Z`,
        })),
        {
          id: "advance-25",
          kind: "advance",
          quantity: 500,
          date: "2026-11-25",
          note: "Advance received",
          recordedAt: "2026-11-25T13:00:00Z",
        },
      ],
    };
    setCard(sample);
    setTerms(sample.terms);
    setWorkerWords(sample.workerWords);
    setHirerWords(sample.hirerWords);
    setSource("SAMPLE");
    setDemo(true);
    setView("ledger");
    setEventDate(today());
    setEntryOpen(false);
    setReminder("");
    clearFeedback();
  }
  function openEntry(nextKind: typeof kind) {
    setKind(nextKind);
    setQuantity(nextKind === "work" ? "1" : "");
    setEventDate(today());
    setEntryOpen(true);
    setLedgerWords("");
    setEntrySource("");
    setEntryReviewed(false);
  }
  function ledgerVoice() {
    if (recording) {
      recognition.current?.stop();
      return;
    }
    if (!allowSpeech) {
      setError(
        "Allow browser speech processing to use the mic, or type your entry.",
      );
      return;
    }
    clearFeedback();
    try {
      recognition.current = listen(
        locale,
        (text) => {
          setLedgerWords((v) => `${v} ${text}`.trim().slice(0, 1000));
          setEntryReviewed(false);
        },
        () => setRecording(false),
        setError,
      );
      setRecording(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function parseLedgerVoice() {
    void run(async () => {
      if (!card) return;
      setEntryReviewed(false);
      const model = createLedgerExtractor(allowCloud, language);
      const initialization = model.initializeDeviceModel();
      if (allowCloud) void initialization.catch(() => {});
      else await initialization;
      const result = await extractLedger(
        model,
        ledgerWords,
        today(),
        card.terms.hoursPerDay,
      );
      setKind(result.entry.kind);
      setQuantity(String(result.entry.quantity));
      setEventDate(result.entry.date);
      setNote(result.entry.note);
      setEntrySource(result.source);
      setMessage(
        "Review the extracted entry below before saving. Nothing has been added yet.",
      );
    });
  }
  const balance = card ? totals(card.terms, card.events) : null;
  const selectedTerms = card?.terms ?? terms;
  const shortDate = (value: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00`).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
        })
      : value;
  const heading =
    view === "capture"
      ? hi
        ? "काम की शर्तें बोलिए"
        : "New voice agreement"
      : view === "review"
        ? "Review agreement"
        : view === "payday"
          ? "Payday check"
          : card?.terms.work || "Work ledger";
  const steps = [
    { id: "capture" as const, label: "Speak", icon: Mic },
    { id: "review" as const, label: "Review", icon: ClipboardList },
    { id: "ledger" as const, label: "Work ledger", icon: Clock3 },
    { id: "payday" as const, label: "Payday", icon: IndianRupee },
  ];
  const recordId = card
    ? demo
      ? "BK-8492"
      : `BK-${card.id.slice(0, 4).toUpperCase()}`
    : "DRAFT";
  const aiLabel =
    source.toUpperCase() === "ON_DEVICE"
      ? "On-device AI"
      : source.toUpperCase() === "IN_CLOUD"
        ? "Cloud AI"
        : demo
          ? "Sample · no AI request"
          : "";
  const readButton = selectedTerms && (
    <button
      className="audio-card"
      onClick={() =>
        speak(
          summary(selectedTerms, hi, card?.status === "confirmed"),
          locale,
          setError,
        )
      }
    >
      <span className="play-icon">
        <Play size={22} fill="currentColor" />
      </span>
      <span>
        <strong>Listen to {card ? "your agreement" : "the summary"}</strong>
        <small>{hi ? "हिन्दी" : "English"} · Read aloud</small>
      </span>
      <Volume2 className="audio-volume" size={24} />
    </button>
  );
  const entryForm = card && entryOpen && (
    <section className="entry-form">
      <div className="section-heading">
        <h3>Add a ledger entry</h3>
        <button
          className="text-button"
          onClick={() => {
            recognition.current?.abort();
            setRecording(false);
            setEntryOpen(false);
          }}
        >
          Cancel
        </button>
      </div>
      <div className="ledger-voice">
        <label>
          Say what happened
          <textarea
            value={ledgerWords}
            maxLength={1000}
            disabled={busy || recording}
            onChange={(e) => {
              setLedgerWords(e.target.value);
              setEntryReviewed(false);
            }}
            placeholder="I worked eight hours today, or I received a ₹500 advance today."
          />
        </label>
        <div className="voice-entry-actions">
          <button
            className="orange-outline"
            disabled={busy}
            onClick={ledgerVoice}
          >
            {recording ? <Square size={17} /> : <Mic size={17} />}{" "}
            {recording ? "Stop" : "Speak entry"}
          </button>
          <button
            className="secondary"
            disabled={busy || recording || !ledgerWords.trim()}
            onClick={parseLedgerVoice}
          >
            Fill from voice or text
          </button>
        </div>
        <label className="consent">
          <input
            type="checkbox"
            checked={allowSpeech}
            disabled={recording}
            onChange={(e) => setAllowSpeech(e.target.checked)}
          />
          <span>
            Allow browser speech processing. Audio may be processed online.
          </span>
        </label>
        <label className="consent">
          <input
            type="checkbox"
            checked={allowCloud}
            disabled={busy}
            onChange={(e) => setAllowCloud(e.target.checked)}
          />
          <span>Allow cloud AI if on-device AI is unavailable.</span>
        </label>
        {entrySource && (
          <p className="helper">
            {entrySource.toUpperCase() === "ON_DEVICE"
              ? "On-device AI"
              : "Cloud AI"}{" "}
            · Review before saving
          </p>
        )}
      </div>
      <fieldset disabled={busy || recording} className="entry-fields">
        <div className="field-grid">
          <label>
            Entry type
            <span className="select-wrap">
              <select
                value={kind}
                onChange={(e) => {
                  const k = e.target.value as typeof kind;
                  setKind(k);
                  setEntryReviewed(false);
                  setQuantity(k === "work" ? "1" : "");
                }}
              >
                <option value="work">Workday</option>
                <option value="advance">Advance received</option>
                <option value="payment">Payment received</option>
              </select>
              <ChevronDown size={16} />
            </span>
          </label>
          <label>
            {kind === "work" ? "Days worked (up to 1)" : "Amount received (₹)"}
            <input
              type="number"
              min="0.01"
              max={kind === "work" ? 1 : 100000}
              step="0.01"
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value);
                setEntryReviewed(false);
              }}
            />
          </label>
          <label>
            Date
            <input
              type="date"
              value={eventDate}
              onChange={(e) => {
                setEventDate(e.target.value);
                setEntryReviewed(false);
              }}
            />
          </label>
          <label>
            Note (optional)
            <input
              value={note}
              maxLength={300}
              onChange={(e) => {
                setNote(e.target.value);
                setEntryReviewed(false);
              }}
              placeholder="What happened?"
            />
          </label>
        </div>
      </fieldset>
      <button
        className="text-button"
        disabled={busy || recording}
        onClick={() =>
          speak(
            `${kind === "work" ? `Worked ${Number(quantity) * card.terms.hoursPerDay} hours, ${quantity} agreed day(s)` : `${kind === "advance" ? "Advance" : "Payment"} received: ${money(Number(quantity))}`}. Date: ${eventDate}. ${note}`,
            locale,
            setError,
          )
        }
      >
        <Volume2 size={16} /> Listen to entry
      </button>
      <label className="consent review-consent">
        <input
          type="checkbox"
          checked={entryReviewed}
          disabled={busy || recording}
          onChange={(e) => setEntryReviewed(e.target.checked)}
        />
        <span>
          I checked the type, amount or hours, and date. This entry cannot be
          edited after saving.
        </span>
      </label>
      <button
        className="primary"
        disabled={busy || recording || !entryReviewed}
        onClick={addEntry}
      >
        <Check size={17} />
        Save entry
      </button>
    </section>
  );
  return (
    <div className="app-frame">
      <aside className="sidebar">
        <a className="brand" href="/">
          <span className="brand-icon">
            <Mic size={24} />
          </span>
          BolKarar
        </a>
        <button
          className="primary new-button"
          onClick={newAgreement}
          disabled={busy || recording}
        >
          <Plus size={19} />
          New voice agreement
        </button>
        <p className="nav-label">YOUR WORKSPACE</p>
        <nav className="side-nav" aria-label="Workspace">
          {steps.map((step) => (
            <button
              key={step.id}
              className={view === step.id ? "nav-item active" : "nav-item"}
              disabled={
                busy ||
                recording ||
                (step.id === "review" && !terms) ||
                ((step.id === "ledger" || step.id === "payday") && !card)
              }
              onClick={() =>
                step.id === "capture" && card
                  ? newAgreement()
                  : setView(step.id)
              }
            >
              <step.icon size={19} />
              {step.label}
              {view === step.id && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="section-heading">
          <p className="nav-label">EXPLORE A SAMPLE</p>
        </div>
        <button
          className={`agreement-nav ${demo && card ? "selected" : ""}`}
          onClick={openSampleWorkspace}
          disabled={busy || recording}
        >
          <div>
            <strong>House Painting</strong>
            <span>BK-8492</span>
          </div>
          <p>₹900 / day · 6 days</p>
          <small>Sample record</small>
        </button>
        {records.map((r) => (
          <button
            className="agreement-nav"
            key={r.id}
            disabled={busy}
            onClick={() => {
              history.replaceState(
                null,
                "",
                `/?agreement=${encodeURIComponent(r.id)}`,
              );
              setCard(r);
              setEntryOpen(false);
              setEventDate(today());
              setTerms(r.terms);
              setSource(r.source);
              setDemo(false);
              setView("ledger");
              setReminder("");
            }}
          >
            <strong>{r.terms.work}</strong>
            <p>{money(r.terms.dailyRate)} / day</p>
          </button>
        ))}
        {cloudStorageEnabled && (
          <button
            className="text-button"
            onClick={() =>
              void run(async () => setRecords(await loadCloudRecords()))
            }
          >
            Load saved agreements
          </button>
        )}
        <div className="sidebar-bottom">
          <div className="profile">
            <span className="avatar">
              <UserRound size={20} />
            </span>
            <div>
              <strong>Your work wallet</strong>
              <small>{demo ? "Exploring a sample" : "Saved agreements"}</small>
            </div>
          </div>
          <a href="/privacy">Privacy Policy</a>
        </div>
      </aside>
      <main className="main-workspace">
        <header className="workspace-header">
          <div className="mobile-brand">
            <span className="brand-icon">
              <Mic size={19} />
            </span>
            <strong>BolKarar</strong>
          </div>
          <div className="heading-group">
            <h1>{heading}</h1>
            {card && <span className="id-tag">#{recordId}</span>}
            {demo && <span className="sample-badge">Sample</span>}
          </div>
          <div className="header-actions">
            <span className="language-select">
              <Languages size={18} />
              <span className="select-wrap">
                <select
                  aria-label="Voice and summary language"
                  value={language}
                  disabled={busy || recording}
                  onChange={(e) => setLanguage(e.target.value as "en" | "hi")}
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी</option>
                </select>
                <ChevronDown size={15} />
              </span>
            </span>
            {card && (
              <button className="secondary export-top" onClick={download}>
                <Download size={17} />
                Export record
              </button>
            )}
            <button
              className="icon-button mobile-new"
              aria-label="New agreement"
              onClick={newAgreement}
            >
              <Plus size={21} />
            </button>
          </div>
        </header>
        <nav className="step-tabs" aria-label="Agreement steps">
          {steps.map((step, i) => (
            <button
              key={step.id}
              className={view === step.id ? "step-tab current" : "step-tab"}
              disabled={
                busy ||
                recording ||
                (step.id === "review" && !terms) ||
                ((step.id === "ledger" || step.id === "payday") && !card)
              }
              onClick={() =>
                step.id === "capture" && card
                  ? newAgreement()
                  : setView(step.id)
              }
            >
              <span>{i + 1}</span>
              {step.label}
            </button>
          ))}
        </nav>
        <div className="feedback" aria-live="polite">
          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}
          {message && <p className="notice">{message}</p>}
        </div>
        {cloudStorageEnabled && (
          <CloudAccount
            key={`${user?.uid ?? "connecting"}:${card?.id ?? "new"}:${invitation}`}
            user={user}
            invitation={invitation}
            onJoined={(joined) => {
              setCard(joined);
              setTerms(joined.terms);
              setSource(joined.source);
              setDemo(false);
              setView("ledger");
              setInvitation("");
              history.replaceState(
                null,
                "",
                `/?agreement=${encodeURIComponent(joined.id)}`,
              );
              void loadCloudRecords()
                .then(setRecords)
                .catch((e) => setError(e.message));
            }}
            card={demo ? null : card}
            allowSpeech={allowSpeech}
            onAllowSpeech={setAllowSpeech}
            locale={locale}
          />
        )}
        {view === "capture" && (
          <div className="content-grid capture-layout">
            <section className="card capture-card">
              <div className="section-heading">
                <span className="eyebrow">START WITH A CONVERSATION</span>
                <span className="subtle-icon">
                  <Mic size={20} />
                </span>
              </div>
              <h2>{hi ? "अपनी बात बोलिए।" : "Speak your work terms."}</h2>
              <p className="subheading">
                {hi
                  ? "काम, मज़दूरी और भुगतान की तारीख — अपनी भाषा में।"
                  : "The work, the rate, and payday. In your own words."}
              </p>
              <div className="try-saying">
                <p>
                  <Sparkles size={15} />
                  TRY SAYING
                </p>
                <blockquote>
                  “I am painting this house for ₹900 a day for six days, payment
                  on Saturday.”
                </blockquote>
              </div>
              <div className="speaker-toggle">
                <button
                  className={speaker === "worker" ? "chosen" : ""}
                  disabled={recording || busy}
                  onClick={() => setSpeaker("worker")}
                >
                  Worker’s turn
                </button>
                <button
                  className={speaker === "hirer" ? "chosen" : ""}
                  disabled={recording || busy}
                  onClick={() => setSpeaker("hirer")}
                >
                  Hirer’s turn
                </button>
              </div>
              <div className={`voice-orbit ${recording ? "listening" : ""}`}>
                <button
                  className="voice-button"
                  onClick={startVoice}
                  disabled={busy}
                  aria-label={
                    recording ? "Stop recording" : `Record ${speaker} version`
                  }
                  aria-pressed={recording}
                >
                  {recording ? (
                    <Square size={38} fill="currentColor" />
                  ) : (
                    <Mic size={48} strokeWidth={1.7} />
                  )}
                </button>
              </div>
              <h3 className="voice-label">
                {recording
                  ? "Listening… tap to stop"
                  : hi
                    ? "बोलने के लिए दबाएँ"
                    : "Tap to speak"}
              </h3>
              <p className="voice-hint">
                {speaker === "worker"
                  ? "Tell us what you agreed."
                  : "Let the hirer explain their version."}
              </p>
              <label className="consent speech-consent">
                <input
                  type="checkbox"
                  checked={allowSpeech}
                  disabled={recording}
                  onChange={(e) => setAllowSpeech(e.target.checked)}
                />
                <span>
                  Allow browser speech processing. Audio may be processed
                  online.
                </span>
              </label>
              <button
                className="text-button type-instead"
                onClick={() => setTranscriptsOpen(!transcriptsOpen)}
              >
                {transcriptsOpen
                  ? "Hide transcripts"
                  : "Type instead or edit your words"}
                <ChevronDown size={15} />
              </button>
              {(transcriptsOpen || workerWords || hirerWords) && (
                <div className="transcripts">
                  <label>
                    Worker’s words
                    <textarea
                      maxLength={4000}
                      value={workerWords}
                      disabled={busy || recording}
                      placeholder="Describe the job…"
                      onChange={(e) => {
                        setWorkerWords(e.target.value);
                        invalidate();
                      }}
                    />
                  </label>
                  <label>
                    Hirer’s words <span>(optional for a draft)</span>
                    <textarea
                      maxLength={4000}
                      value={hirerWords}
                      disabled={busy || recording}
                      placeholder="The hirer’s version…"
                      onChange={(e) => {
                        setHirerWords(e.target.value);
                        invalidate();
                      }}
                    />
                  </label>
                </div>
              )}
              <div className="capture-bottom">
                <label className="consent">
                  <input
                    type="checkbox"
                    checked={allowCloud}
                    disabled={busy}
                    onChange={(e) => setAllowCloud(e.target.checked)}
                  />
                  <span>Allow cloud AI if on-device AI is unavailable.</span>
                </label>
                <button
                  className="primary full"
                  onClick={analyze}
                  disabled={busy || recording || !workerWords.trim()}
                >
                  {busy ? "Reading your words…" : "Review the terms"}
                  <ArrowRight size={18} />
                </button>
              </div>
            </section>
            <aside className="right-column">
              <section className="card how-card">
                <p className="eyebrow">A CLEAR RECORD, TOGETHER</p>
                <h3>
                  From a conversation
                  <br />
                  to a work record.
                </h3>
                <div className="journey">
                  <div>
                    <span>
                      <Mic size={18} />
                    </span>
                    <article>
                      <strong>Speak the terms</strong>
                      <p>Both people get a turn.</p>
                    </article>
                  </div>
                  <div>
                    <span>
                      <ClipboardList size={18} />
                    </span>
                    <article>
                      <strong>Check the details</strong>
                      <p>Listen, correct and save a draft.</p>
                    </article>
                  </div>
                  <div>
                    <span>
                      <Clock3 size={18} />
                    </span>
                    <article>
                      <strong>Keep a daily record</strong>
                      <p>Workdays, advances and payments.</p>
                    </article>
                  </div>
                </div>
              </section>
              <button className="sample-callout" onClick={openSampleWorkspace}>
                <span className="sample-icon">
                  <House size={22} />
                </span>
                <span>
                  <strong>See it with a sample</strong>
                  <small>A painter’s six-day job</small>
                </span>
                <ArrowRight size={18} />
              </button>
              <div className="quiet-note">
                <ShieldCheck size={17} />
                <p>
                  You decide what gets saved.
                  <br />
                  Review every term before continuing.
                </p>
              </div>
              <button
                className="text-button sample-extract"
                onClick={useSample}
                disabled={busy || recording}
              >
                Try sample term extraction
              </button>
            </aside>
          </div>
        )}
        {view === "review" && terms && (
          <div className="content-grid">
            <section className="card review-card">
              {readButton}
              <div className="section-heading">
                <p className="eyebrow">EXTRACTED TERMS</p>
                <button
                  className="text-button"
                  disabled={!!card}
                  onClick={() => {
                    setView("capture");
                    setTranscriptsOpen(true);
                  }}
                >
                  <Mic size={15} />
                  Edit your words
                </button>
              </div>
              <fieldset disabled={!!card} className="field-grid review-fields">
                <label className="span-two">
                  Work
                  <input
                    value={terms.work}
                    maxLength={200}
                    onChange={(e) => editTerm("work", e.target.value)}
                  />
                </label>
                <label>
                  Daily rate (₹)
                  <input
                    type="number"
                    min="1"
                    max="100000"
                    step="0.01"
                    value={terms.dailyRate || ""}
                    onChange={(e) =>
                      editTerm("dailyRate", Number(e.target.value))
                    }
                  />
                </label>
                <label>
                  Duration (days)
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={terms.days || ""}
                    onChange={(e) => editTerm("days", Number(e.target.value))}
                  />
                </label>
                <label>
                  Hours per day
                  <input
                    type="number"
                    min="1"
                    max="24"
                    step="0.5"
                    value={terms.hoursPerDay || ""}
                    onChange={(e) =>
                      editTerm("hoursPerDay", Number(e.target.value))
                    }
                  />
                </label>
                <label>
                  Payday
                  <input
                    value={terms.paymentDate}
                    maxLength={100}
                    placeholder="YYYY-MM-DD"
                    onChange={(e) => editTerm("paymentDate", e.target.value)}
                  />
                </label>
                <label className="span-two">
                  Work location
                  <input
                    value={terms.location}
                    maxLength={200}
                    placeholder="Where will the work happen?"
                    onChange={(e) => editTerm("location", e.target.value)}
                  />
                </label>
              </fieldset>
              {terms.questions.length > 0 && (
                <div className="question-box">
                  <strong>Check these together</strong>
                  <ul>
                    {terms.questions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
              {!card && (
                <>
                  {!demo && (
                    <div className="invite-phone">
                      <label>
                        Worker’s contact phone (not verified)
                        <input
                          type="tel"
                          placeholder="+919876543210"
                          value={workerPhone}
                          onChange={(e) => setWorkerPhone(e.target.value)}
                        />
                      </label>
                      <label>
                        Hirer’s contact phone (not verified)
                        <input
                          type="tel"
                          placeholder="+919876543210"
                          value={hirerPhone}
                          onChange={(e) => setHirerPhone(e.target.value)}
                        />
                      </label>
                      <p className="helper">
                        Check both numbers before saving. The hirer joins using
                        a private link and declares their number. No SMS is
                        sent; numbers are not verified.
                      </p>
                    </div>
                  )}
                  <label className="consent review-consent">
                    <input
                      type="checkbox"
                      checked={reviewed}
                      onChange={(e) => setReviewed(e.target.checked)}
                    />
                    <span>I checked the terms and resolved the questions.</span>
                  </label>
                  <button
                    className="primary full"
                    onClick={saveDraft}
                    disabled={
                      busy ||
                      !reviewed ||
                      (!demo && (!cloudStorageEnabled || !user))
                    }
                  >
                    <Check size={18} />
                    {demo ? "Save sample draft" : "Save shared agreement"}
                  </button>
                  {!demo && !user && (
                    <p className="helper">
                      Connect your browser account above to save and invite the
                      hirer.
                    </p>
                  )}
                  {!demo && !cloudStorageEnabled && (
                    <p className="helper">
                      Cloud saving is being set up. Sample drafts can be
                      explored now.
                    </p>
                  )}
                </>
              )}
              {card && (
                <button
                  className="secondary full"
                  onClick={() => setView("ledger")}
                >
                  Return to work ledger
                  <ArrowRight size={17} />
                </button>
              )}
              {aiLabel && (
                <p className="inference-label">
                  <Sparkles size={13} />
                  {aiLabel}
                </p>
              )}
            </section>
            <aside className="right-column">
              <section className="card">
                <p className="eyebrow">TWO-PARTY CONFIRMATION</p>
                <h3>
                  One version.
                  <br />
                  Two people.
                </h3>
                <p className="subheading small">
                  Each person uses their own browser account and confirms the
                  saved terms. Contact numbers are self-reported.
                </p>
                <div className="person-state">
                  <span className="person-icon">
                    <UserRound size={19} />
                  </span>
                  <div>
                    <strong>Worker</strong>
                    <small>
                      {card?.workerConfirmation
                        ? "Confirmed"
                        : "Confirmation pending"}
                    </small>
                  </div>
                  <span className="status-dot" />
                </div>
                <div className="person-state">
                  <span className="person-icon">
                    <UserRound size={19} />
                  </span>
                  <div>
                    <strong>Hirer</strong>
                    <small>
                      {card?.hirerConfirmation
                        ? "Confirmed"
                        : "Independent confirmation pending"}
                    </small>
                  </div>
                  <span className="status-dot" />
                </div>
                <p className="planned-label">
                  Save, share a private link, then confirm
                </p>
              </section>
              <div className="quiet-note">
                <ShieldCheck size={17} />
                <p>
                  Neither person is marked confirmed until they independently
                  accept.
                </p>
              </div>
            </aside>
          </div>
        )}
        {(view === "ledger" || view === "payday") && card && balance && (
          <div
            className={`content-grid ${view === "payday" ? "payday-layout" : ""}`}
          >
            <div className="left-column">
              {view === "ledger" && (
                <section className="card agreement-card">
                  {readButton}
                  <div className="agreement-terms">
                    <div>
                      <small>DAILY RATE</small>
                      <strong>
                        {money(card.terms.dailyRate)}
                        <span> / day</span>
                      </strong>
                    </div>
                    <div>
                      <small>DURATION</small>
                      <strong>
                        {card.terms.days} days
                        <span> · {card.terms.hoursPerDay}h / day</span>
                      </strong>
                    </div>
                    <div>
                      <small>PAYDAY</small>
                      <strong className="green">
                        {shortDate(card.terms.paymentDate)}
                      </strong>
                    </div>
                  </div>
                  <div className="confirmation-strip">
                    <span>
                      <UserRound size={15} />
                      Worker ·{" "}
                      {card.workerConfirmation ? "Confirmed" : "Pending"}
                    </span>
                    <span>
                      <Clock3 size={15} />
                      Hirer · {card.hirerConfirmation ? "Confirmed" : "Pending"}
                    </span>
                  </div>
                </section>
              )}
              <section className="card ledger-card">
                <div className="section-heading">
                  <p className="eyebrow">
                    {view === "payday"
                      ? "YOUR PAYMENT RECORD"
                      : "WORK & ADVANCE LEDGER"}
                  </p>
                  <button
                    className="orange-outline"
                    onClick={() =>
                      openEntry(view === "payday" ? "payment" : "work")
                    }
                  >
                    <Plus size={16} />
                    {view === "payday" ? "Add payment" : "Add entry"}
                  </button>
                </div>
                {view === "ledger" && (
                  <div className="mobile-balance">
                    <small>NET BALANCE DUE</small>
                    <strong>{money(balance.balance)}</strong>
                    <span>
                      {money(balance.earned)} earned · {money(balance.paid)}{" "}
                      received
                    </span>
                  </div>
                )}
                {entryForm}
                {card.events.length === 0 ? (
                  <div className="empty-state">
                    <Clock3 size={30} />
                    <h3>Your first day starts here.</h3>
                    <p>Add a workday or an advance to begin the ledger.</p>
                    <button
                      className="primary"
                      onClick={() => openEntry("work")}
                    >
                      <Plus size={17} />
                      Log a workday
                    </button>
                  </div>
                ) : (
                  <div className="timeline">
                    {[...card.events]
                      .sort(
                        (a, b) =>
                          b.date.localeCompare(a.date) ||
                          b.recordedAt.localeCompare(a.recordedAt),
                      )
                      .map((e) => (
                        <div
                          className={`timeline-row ${e.kind === "work" ? "work" : "received"}`}
                          key={e.id}
                        >
                          <span className="event-icon">
                            {e.kind === "work" ? (
                              <Clock3 size={21} />
                            ) : (
                              <IndianRupee size={21} />
                            )}
                          </span>
                          <div className="event-detail">
                            <strong>
                              {e.kind === "work"
                                ? `Worked ${e.quantity * card.terms.hoursPerDay} hours`
                                : e.kind === "advance"
                                  ? "Advance received"
                                  : "Payment received"}
                            </strong>
                            <small>
                              {shortDate(e.date)} ·{" "}
                              {demo
                                ? "Sample report"
                                : e.authorUid === card.workerUid
                                  ? "Reported by worker"
                                  : "Reported by hirer"}
                              {e.note ? ` · ${e.note}` : ""}
                            </small>
                          </div>
                          <strong className="event-amount">
                            {e.kind === "work" ? "+" : "−"}
                            {money(
                              e.kind === "work"
                                ? e.quantity * card.terms.dailyRate
                                : e.quantity,
                            )}
                          </strong>
                        </div>
                      ))}
                  </div>
                )}
                <div className="ledger-bottom">
                  <span>
                    {card.events.length} entries · {balance.worked} of{" "}
                    {card.terms.days} days recorded
                  </span>
                  <button
                    className="text-button"
                    onClick={() => window.print()}
                  >
                    <FileText size={14} />
                    Print
                  </button>
                </div>
              </section>
              {view === "payday" && (
                <section className="card payment-note">
                  <div className="section-heading">
                    <p className="eyebrow">NEUTRAL REMINDER</p>
                    <MessageCircle size={19} />
                  </div>
                  <p>{reminder || paymentMessage(card)}</p>
                  <button
                    className="secondary"
                    onClick={() =>
                      void run(async () => {
                        await navigator.clipboard.writeText(
                          reminder || paymentMessage(card),
                        );
                        setMessage(
                          "Reminder copied. You decide where to share it.",
                        );
                      })
                    }
                  >
                    Copy message
                  </button>
                  <span className="helper">Nothing is sent automatically.</span>
                </section>
              )}
            </div>
            <aside className="right-column">
              <section className="card settlement-card">
                <p className="eyebrow">PAYDAY SETTLEMENT</p>
                <div className="balance-block">
                  <small>NET BALANCE DUE</small>
                  <strong>{money(balance.balance)}</strong>
                  <span>From recorded work</span>
                </div>
                <dl className="settlement-lines">
                  <div>
                    <dt>Earned · {balance.worked} days</dt>
                    <dd>{money(balance.earned)}</dd>
                  </div>
                  <div>
                    <dt>Advances received</dt>
                    <dd>
                      {money(
                        card.events
                          .filter((e) => e.kind === "advance")
                          .reduce((n, e) => n + e.quantity, 0),
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Payments received</dt>
                    <dd>
                      {money(
                        card.events
                          .filter((e) => e.kind === "payment")
                          .reduce((n, e) => n + e.quantity, 0),
                      )}
                    </dd>
                  </div>
                </dl>
                {balance.balance > 0 ? (
                  <div className="balance-alert">
                    <span>Remaining balance</span>
                    <strong>{money(balance.balance)}</strong>
                  </div>
                ) : (
                  <div className="balance-clear">
                    <Check size={17} />
                    {balance.balance === 0
                      ? "No balance on recorded work"
                      : "Received above recorded earnings"}
                  </div>
                )}
                <p className="forecast">
                  {money(balance.planned)} planned for all {card.terms.days}{" "}
                  days.
                </p>
                {view === "ledger" && (
                  <button
                    className="primary full"
                    onClick={() => setView("payday")}
                  >
                    Check payday
                    <ArrowRight size={17} />
                  </button>
                )}
              </section>
              <section className="card next-steps">
                <p className="eyebrow">NEXT STEPS</p>
                <button
                  className="action-row"
                  onClick={() => {
                    setReminder(paymentMessage(card));
                    setView("payday");
                  }}
                >
                  <span className="action-icon orange">
                    <MessageCircle size={20} />
                  </span>
                  <span>
                    <strong>Prepare a reminder</strong>
                    <small>A neutral message for the hirer</small>
                  </span>
                  <ChevronRight size={18} />
                </button>
                <button className="action-row" onClick={download}>
                  <span className="action-icon">
                    <FileText size={20} />
                  </span>
                  <span>
                    <strong>Export your timeline</strong>
                    <small>Work and payments · JSON</small>
                  </span>
                  <ChevronRight size={18} />
                </button>
                <div className="planned-feature">
                  <ShieldCheck size={18} />
                  <span>Official help navigation</span>
                  <small>Planned</small>
                </div>
              </section>
              <div className="quiet-note">
                <ShieldCheck size={16} />
                <p>
                  {demo
                    ? "Sample record · kept for this session."
                    : card.status === "confirmed"
                      ? "Agreement terms confirmed by both people."
                      : "Agreement confirmation pending."}{" "}
                  A shared record, not legal advice.
                </p>
              </div>
            </aside>
          </div>
        )}
        <footer className="mobile-footer">
          <a href="/privacy">Privacy Policy</a>
        </footer>
      </main>
    </div>
  );
}
