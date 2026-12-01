// Customer side: "My complaints" dashboard (own tickets only) and the complaint form.
import { useCallback, useEffect, useState } from "react";
import TicketList from "./TicketList";
import ComplaintForm from "./ComplaintForm";
import AppHeader from "./AppHeader";
import { fetchTickets, getCustomerStats, sortByDate } from "../../ticket-utils";
import type { AuthUser, Ticket } from "../types/ticket";

interface CustomerAppProps {
  user: AuthUser;
  onLogout: () => void;
}

function CustomerApp({ user, onLogout }: CustomerAppProps) {
  const [view, setView] = useState<"dashboard" | "new">("dashboard");
  // The server only returns this customer's own tickets.
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const loadTickets = useCallback(async () => {
    try {
      setLoading(true);
      setApiError("");
      setTickets(await fetchTickets(user.token));
    } catch {
      setApiError("Could not load your complaints.");
    } finally {
      setLoading(false);
    }
  }, [user.token]);

  useEffect(() => { loadTickets(); }, [loadTickets]);

  // Stable callbacks so the form's countdown timer is not restarted on every render.
  const handleDone = useCallback((saved: Ticket | null) => {
    if (saved) setTickets((prev) => [...prev.filter((t) => t.id !== saved.id), saved]);
    setView("dashboard");
  }, []);
  const handleCancel = useCallback(() => setView("dashboard"), []);

  const stats = getCustomerStats(tickets);

  return (
    <div style={{ maxWidth: "640px", margin: "0 auto", padding: "20px", fontFamily: "sans-serif" }}>
      <AppHeader title="My complaints" user={user} onLogout={onLogout}>
        {view === "dashboard" && (
          <button onClick={() => setView("new")}
            style={{ padding: "6px 14px", borderRadius: "8px", border: "none",
              background: "#1d4ed8", color: "white", cursor: "pointer" }}>
            + New complaint
          </button>
        )}
      </AppHeader>

      {view === "new" && (
        <ComplaintForm user={user} onDone={handleDone} onCancel={handleCancel} />
      )}

      {view === "dashboard" && (
        <>
          {/* Stats row: this customer's complaints only */}
          <div style={{ display: "flex", gap: "12px", marginBottom: "20px" }}>
            {([
              ["Total", stats.total, "#111827"],
              ["Processing", stats.processing, "#1d4ed8"],
              ["Completed", stats.completed, "#15803d"],
            ] as const).map(([label, value, color]) => (
              <div key={label} style={{ flex: 1, background: "#f1f5f9", padding: "12px", borderRadius: "8px", textAlign: "center" }}>
                <div style={{ fontSize: "22px", fontWeight: "bold", color }}>{value}</div>
                <div style={{ fontSize: "12px", color: "#6b7280" }}>{label.toUpperCase()}</div>
              </div>
            ))}
          </div>

          {apiError && (
            <div style={{ background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: "8px",
              padding: "12px", marginBottom: "16px", color: "#b91c1c", fontSize: "14px" }}>
              {apiError}
            </div>
          )}

          {loading ? <p style={{ color: "#6b7280" }}>Loading your complaints…</p>
            : tickets.length === 0
              ? <p style={{ color: "#6b7280" }}>You have not raised any complaints yet.</p>
              : <TicketList tickets={sortByDate(tickets)} viewer="customer" />}
        </>
      )}
    </div>
  );
}

export default CustomerApp;
