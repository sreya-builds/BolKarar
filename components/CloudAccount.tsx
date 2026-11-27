"use client";
import { useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { Mic, Square, ShieldCheck, Link as LinkIcon } from "lucide-react";
import {
  anonymousSession,
  confirmCloudRecord,
  joinInvitation,
} from "../lib/firebase";
import type { RecordCard } from "../lib/domain";
import { listen } from "../lib/speech";

export default function CloudAccount({
  user,
  card,
  allowSpeech,
  onAllowSpeech,
  locale,
  invitation,
  onJoined,
}: {
  user: User | null;
  card: RecordCard | null;
  allowSpeech: boolean;
  onAllowSpeech: (v: boolean) => void;
  locale: string;
  invitation: string;
  onJoined: (card: RecordCard) => void;
}) {
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [failure, setFailure] = useState("");
  const [statement, setStatement] = useState("");
  const [method, setMethod] = useState<"voice" | "typed">("typed");
  const [accepted, setAccepted] = useState(false);
  const [recording, setRecording] = useState(false);
  const [joinPhone, setJoinPhone] = useState("+91");
  const [joinConsent, setJoinConsent] = useState(false);
  const speech = useRef<ReturnType<typeof listen> | null>(null);
  const lock = useRef(false);
  useEffect(() => () => speech.current?.abort(), []);
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setFailure("");
    setFeedback("");
    try {
      await action();
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "Please try again.");
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  const role = card && user?.uid === card.workerUid ? "worker" : "hirer";
  const mine =
    role === "worker" ? card?.workerConfirmation : card?.hirerConfirmation;
  function voice() {
    if (recording) {
      speech.current?.stop();
      return;
    }
    if (!allowSpeech) {
      setFailure(
        "Allow browser speech processing below, or type your confirmation.",
      );
      return;
    }
    setFailure("");
    setAccepted(false);
    try {
      speech.current = listen(
        locale,
        (text) => {
          setStatement(text.slice(0, 500));
          setMethod("voice");
        },
        () => setRecording(false),
        setFailure,
      );
      setRecording(true);
    } catch (e) {
      setFailure((e as Error).message);
    }
  }
  return (
    <section
      className="card cloud-account"
      aria-label="Browser account and shared agreement"
    >
      <div className="section-heading">
        <h3>
          <ShieldCheck size={18} />{" "}
          {user
            ? "Saved to this browser’s account"
            : "Connecting your work wallet"}
        </h3>
        {!user && (
          <button
            className="text-button"
            disabled={pending}
            onClick={() =>
              void run(async () => {
                await anonymousSession();
              })
            }
          >
            Reconnect
          </button>
        )}
      </div>
      <p className="helper">
        No sign-in or OTP. Phone numbers are self-reported, not verified. Keep
        this browser’s data to retain access, and export important records.
      </p>
      {invitation && (
        <div className="shared-confirmation">
          <h3>Join as the hirer</h3>
          <p className="helper">
            This private link can be used once. Enter the contact number given
            to the worker. Joining lets you review the agreement; it does not
            accept the terms.
          </p>
          <label>
            Your contact phone
            <input
              type="tel"
              value={joinPhone}
              disabled={pending}
              onChange={(e) => setJoinPhone(e.target.value)}
            />
          </label>
          <label className="consent review-consent">
            <input
              type="checkbox"
              checked={joinConsent}
              onChange={(e) => setJoinConsent(e.target.checked)}
            />
            <span>
              I am the intended hirer and understand this number is not
              verified.
            </span>
          </label>
          <button
            className="primary"
            disabled={pending || !user || !joinConsent}
            onClick={() =>
              void run(async () => {
                const joined = await joinInvitation(invitation, joinPhone);
                onJoined(joined);
              })
            }
          >
            Join and review terms
          </button>
        </div>
      )}
      {card?.workerUid && user && (
        <div className="shared-confirmation">
          <p className="eyebrow">SHARED AGREEMENT</p>
          <p>
            Worker: {card.workerConfirmation ? "Confirmed" : "Pending"} · Hirer:{" "}
            {card.hirerConfirmation
              ? "Confirmed"
              : card.hirerUid
                ? "Joined, confirmation pending"
                : "Not joined"}
          </p>
          <p className="helper">
            Review the saved agreement terms before accepting. Terms stay fixed
            after saving. These are statements from separate browser accounts,
            not identity verification. Ledger entries remain individual reports.
          </p>
          {role === "worker" && !card.hirerUid && (
            <button
              className="secondary"
              onClick={() =>
                void run(async () => {
                  await navigator.clipboard.writeText(
                    `${location.origin}/#invite=${card.invitationToken}`,
                  );
                  setFeedback(
                    "Private invitation copied. Share only with the hirer. It expires after seven days and opens in a separate browser account.",
                  );
                })
              }
            >
              <LinkIcon size={16} /> Copy private invitation
            </button>
          )}
          {mine ? (
            <p className="confirmation-success">
              You confirmed by {mine.method}
              {mine.acceptedAt
                ? ` on ${new Date(mine.acceptedAt).toLocaleString()}`
                : ""}
              .
            </p>
          ) : (
            <>
              <label>
                Your confirmation as {role}
                <textarea
                  maxLength={500}
                  placeholder="I have reviewed these terms and agree to them."
                  value={statement}
                  disabled={pending || recording}
                  onChange={(e) => {
                    setStatement(e.target.value);
                    setMethod("typed");
                    setAccepted(false);
                  }}
                />
              </label>
              <label className="consent review-consent">
                <input
                  type="checkbox"
                  checked={allowSpeech}
                  disabled={recording}
                  onChange={(e) => onAllowSpeech(e.target.checked)}
                />
                <span>
                  Allow browser speech processing. Audio may be processed
                  online.
                </span>
              </label>
              <button
                className="orange-outline"
                disabled={pending}
                onClick={voice}
              >
                {recording ? <Square size={16} /> : <Mic size={16} />}{" "}
                {recording ? "Stop" : "Speak confirmation"}
              </button>
              <label className="consent review-consent">
                <input
                  type="checkbox"
                  checked={accepted}
                  disabled={recording}
                  onChange={(e) => setAccepted(e.target.checked)}
                />
                <span>
                  I reviewed the saved terms and intend this statement as my
                  acceptance.
                </span>
              </label>
              <button
                className="primary"
                disabled={
                  pending ||
                  recording ||
                  !accepted ||
                  statement.trim().length < 3
                }
                onClick={() =>
                  void run(async () => {
                    await confirmCloudRecord(card, statement, method);
                    setAccepted(false);
                    setFeedback(
                      "Your acceptance is saved. The other person confirms separately.",
                    );
                  })
                }
              >
                Confirm these terms
              </button>
            </>
          )}
        </div>
      )}
      {feedback && (
        <p role="status" className="helper">
          {feedback}
        </p>
      )}
      {failure && (
        <p role="alert" className="auth-error">
          {failure}
        </p>
      )}
    </section>
  );
}
