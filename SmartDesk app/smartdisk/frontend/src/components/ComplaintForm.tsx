// Customer complaint form, in three steps:
//   1. write  — name/email (pre-filled from the account), complaint text, live AI hint
//   2. review — see the AI's urgency; the customer may raise it, never lower it
//   3. done   — confirmation with a countdown back to the customer's dashboard
import { useEffect, useState } from "react";
import {
  isValidEmail, submitTicket, suggestTicket, canRaiseTo,
  MAX_SUBJECT_LENGTH, MIN_SUGGEST_LENGTH,
} from "../../ticket-utils";
import type { AuthUser, Ticket, TicketSuggestion, Urgency } from "../types/ticket";

interface ComplaintFormProps {
  user: AuthUser;
  // Called with the saved ticket once the countdown ends (or the customer skips it).
  onDone: (saved: Ticket | null) => void;
  onCancel: () => void;
}

const SUGGEST_DEBOUNCE_MS = 1000;
const RETURN_COUNTDOWN_S = 10;
const URGENCIES: Urgency[] = ["LOW", "MEDIUM", "HIGH"];

const urgencyColor: Record<Urgency, string> = { LOW: "#15803d", MEDIUM: "#c2410c", HIGH: "#dc2626" };

const inputStyle = {
  width: "100%", padding: "8px 12px", borderRadius: "8px",
  border: "1px solid #d1d5db", fontSize: "14px", boxSizing: "border-box" as const,
};
const labelStyle = {
  display: "block", fontSize: "13px", fontWeight: "500", marginBottom: "4px", color: "#374151",
};
const primaryButton = {
  flex: 1, padding: "10px", borderRadius: "8px", border: "none", background: "#1d4ed8",
  color: "white", fontSize: "15px", fontWeight: "500", cursor: "pointer",
};
const secondaryButton = {
  padding: "10px 16px", borderRadius: "8px", border: "1px solid #d1d5db",
  background: "white", color: "#374151", fontSize: "15px", cursor: "pointer",
};

// The hint is tied to the exact text it was made for, so a stale one is never shown as current.
interface Hint { text: string; suggestion: TicketSuggestion | null }

function ComplaintForm({ user, onDone, onCancel }: ComplaintFormProps) {
  const [step, setStep] = useState<"write" | "review" | "done">("write");
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [subject, setSubject] = useState("");
  const [error, setError] = useState("");

  const [hint, setHint] = useState<Hint | null>(null);

  // The urgency the AI suggested for the final text (null = AI unavailable).
  const [aiUrgency, setAiUrgency] = useState<Urgency | null>(null);
  // What the customer picked on the review step. null = leave it to staff (only when no AI).
  const [chosen, setChosen] = useState<Urgency | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [saved, setSaved] = useState<Ticket | null>(null);
  const [countdown, setCountdown] = useState(RETURN_COUNTDOWN_S);

  const text = subject.trim();
  const hintIsCurrent = hint !== null && hint.text === text;

  // Live AI hint: wait until the customer pauses typing, then ask once.
  // Each new keystroke cancels the pending timer and any request in flight.
  useEffect(() => {
    if (step !== "write" || text.length < MIN_SUGGEST_LENGTH) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const suggestion = await suggestTicket(text, user.token, controller.signal);
      if (controller.signal.aborted) return;
      setHint({ text, suggestion });
    }, SUGGEST_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, step, user.token]);

  // One countdown timer on the success screen; returns to the dashboard at 0.
  useEffect(() => {
    if (step !== "done") return;
    if (countdown <= 0) {
      onDone(saved);
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [step, countdown, saved, onDone]);

  const goToReview = async () => {
    if (!name.trim() || !email.trim() || !text) {
      setError("Please fill in all fields");
      return;
    }
    if (!isValidEmail(email)) {
      setError("Please enter a valid email address");
      return;
    }
    if (subject.length > MAX_SUBJECT_LENGTH) {
      setError(`Your complaint must be under ${MAX_SUBJECT_LENGTH} characters`);
      return;
    }
    setError("");

    // Use the live hint if it matches the final text; otherwise ask the AI now.
    let suggestion = hintIsCurrent ? hint.suggestion : null;
    if (!hintIsCurrent && text.length >= MIN_SUGGEST_LENGTH) {
      setPreparing(true);
      suggestion = await suggestTicket(text, user.token);
      setHint({ text, suggestion });
      setPreparing(false);
    }
    const ai = suggestion?.urgency ?? null;
    setAiUrgency(ai);
    setChosen(ai);
    setStep("review");
  };

  const handleSubmit = async () => {
    setError("");
    setSubmitting(true);
    // Only send an urgency when the customer actually changed it (or the AI gave none).
    const requested = chosen !== aiUrgency ? chosen : null;
    const result = await submitTicket(name.trim(), email.trim(), text, requested, user.token);
    setSubmitting(false);
    if (!result) {
      setError("Could not submit your complaint. Please try again.");
      return;
    }
    setSaved(result);
    setCountdown(RETURN_COUNTDOWN_S);
    setStep("done");
  };

  const card = {
    background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px",
    padding: "20px", marginBottom: "24px",
  };

  const errorBox = error && (
    <div style={{ background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: "8px",
      padding: "10px 14px", marginBottom: "12px", color: "#b91c1c", fontSize: "14px" }}>
      {error}
    </div>
  );

  // ── Step 3: success ───────────────────────────────────────
  if (step === "done") {
    return (
      <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: "8px", padding: "20px", textAlign: "center" }}>
        <h3 style={{ color: "#15803d", marginTop: 0 }}>Complaint submitted</h3>
        {saved && (
          <p style={{ color: "#166534" }}>
            Your ticket number is <strong>#{saved.id}</strong>
            {saved.urgency !== "UNCLASSIFIED" && <> · urgency <strong>{saved.urgency}</strong></>}.
            <br />We will get back to you shortly.
          </p>
        )}
        <p style={{ color: "#9ca3af", fontSize: "13px" }}>
          Returning to your complaints in {countdown} second{countdown !== 1 ? "s" : ""}…
        </p>
        <button onClick={() => onDone(saved)} style={{ ...secondaryButton, borderColor: "#86efac" }}>
          Back to my complaints now
        </button>
      </div>
    );
  }

  // ── Step 2: review urgency ────────────────────────────────
  if (step === "review") {
    return (
      <div style={card}>
        <h2 style={{ margin: "0 0 16px", fontSize: "18px" }}>Check the urgency</h2>
        {errorBox}

        <div style={{ fontSize: "14px", color: "#374151", background: "white", border: "1px solid #e2e8f0",
          borderRadius: "8px", padding: "10px 12px", marginBottom: "16px", whiteSpace: "pre-wrap" }}>
          {text}
        </div>

        {aiUrgency ? (
          <p style={{ fontSize: "14px", color: "#374151", margin: "0 0 10px" }}>
            Our AI rated this <strong style={{ color: urgencyColor[aiUrgency] }}>{aiUrgency}</strong>.
            {aiUrgency !== "HIGH"
              ? " If it is more urgent for you, you can raise it."
              : " This is already the highest level."}
          </p>
        ) : (
          <p style={{ fontSize: "14px", color: "#374151", margin: "0 0 10px" }}>
            Our AI could not rate this right now. Choose an urgency, or leave it and our team will decide.
          </p>
        )}

        <div style={{ display: "flex", gap: "8px", marginBottom: "20px" }}>
          {URGENCIES.map((level) => {
            const allowed = canRaiseTo(aiUrgency, level);
            const selected = chosen === level;
            return (
              <button
                key={level}
                disabled={!allowed}
                onClick={() => setChosen(!aiUrgency && selected ? null : level)}
                title={allowed ? undefined : "You can raise the urgency, but not lower it"}
                style={{
                  flex: 1, padding: "10px", borderRadius: "8px", fontSize: "14px", fontWeight: 600,
                  border: `2px solid ${selected ? urgencyColor[level] : "#d1d5db"}`,
                  background: selected ? urgencyColor[level] : "white",
                  color: selected ? "white" : allowed ? urgencyColor[level] : "#9ca3af",
                  cursor: allowed ? "pointer" : "not-allowed",
                  opacity: allowed ? 1 : 0.5,
                }}
              >
                {level}
                {level === aiUrgency && <div style={{ fontSize: "11px", fontWeight: 400 }}>AI suggestion</div>}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: "8px" }}>
          <button onClick={() => { setError(""); setStep("write"); }} disabled={submitting} style={secondaryButton}>
            Back
          </button>
          <button onClick={handleSubmit} disabled={submitting}
            style={{ ...primaryButton, opacity: submitting ? 0.7 : 1 }}>
            {submitting ? "Submitting…" : "Submit complaint"}
          </button>
        </div>
      </div>
    );
  }

  // ── Step 1: write the complaint ───────────────────────────
  const showHint = text.length >= MIN_SUGGEST_LENGTH;
  return (
    <div style={card}>
      <h2 style={{ margin: "0 0 16px", fontSize: "18px" }}>Raise a complaint</h2>
      {errorBox}

      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyle}>Your name</label>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} />
      </div>

      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyle}>Email address</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} />
        <div style={{ fontSize: "12px", color: "#9ca3af", marginTop: "4px" }}>
          {user.isDemo
            ? "Demo mode: enter any name and email you like."
            : "Filled in from your account. Change it if we should reply somewhere else."}
        </div>
      </div>

      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyle}>Describe your issue</label>
        <textarea
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="e.g. My front wheel is making a grinding noise since yesterday"
          rows={4}
          style={{ ...inputStyle, resize: "vertical" }}
        />
        <div style={{ fontSize: "12px", color: subject.length > MAX_SUBJECT_LENGTH ? "#b91c1c" : "#9ca3af",
          textAlign: "right", marginTop: "4px" }}>
          {subject.length}/{MAX_SUBJECT_LENGTH}
        </div>
      </div>

      {/* Live AI hint */}
      {showHint && (
        <div style={{ background: "#eef2ff", border: "1px solid #c7d2fe", borderRadius: "8px",
          padding: "10px 12px", marginBottom: "16px", fontSize: "13px", color: "#3730a3" }}>
          {/* While the customer keeps typing, the previous hint stays visible but dimmed. */}
          {!hint?.suggestion && !hintIsCurrent && <span>AI is reading your complaint…</span>}
          {hintIsCurrent && !hint.suggestion && (
            <span>AI suggestions are not available right now. You can still submit.</span>
          )}
          {hint?.suggestion && (
            <>
              <div style={{ opacity: hintIsCurrent ? 1 : 0.6 }}>
                <strong>AI thinks:</strong>{" "}
                <span style={{ color: urgencyColor[hint.suggestion.urgency], fontWeight: 700 }}>
                  {hint.suggestion.urgency}
                </span>
                {" · "}{hint.suggestion.category}
              </div>
              {hint.suggestion.tips.length > 0 && (
                <ul style={{ margin: "6px 0 0", paddingLeft: "18px", opacity: hintIsCurrent ? 1 : 0.6 }}>
                  {hint.suggestion.tips.map((tip) => <li key={tip}>{tip}</li>)}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      <div style={{ display: "flex", gap: "8px" }}>
        <button onClick={onCancel} style={secondaryButton}>Cancel</button>
        <button onClick={goToReview} disabled={preparing} style={{ ...primaryButton, opacity: preparing ? 0.7 : 1 }}>
          {preparing ? "Checking urgency…" : "Next: check urgency"}
        </button>
      </div>
    </div>
  );
}

export default ComplaintForm;
