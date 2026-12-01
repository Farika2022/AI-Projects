// Staff side: every customer's tickets, with stats, search, filters, sorting
// and status buttons. Staff don't submit tickets — customers do.
import { useEffect, useState } from "react";
import TicketList from "./TicketList";
import {
  getTicketStats, fetchTickets, updateTicketStatus,
  sortByUrgency, sortByDate, sortByStatus, searchTickets,
} from "../../ticket-utils";
import type { AuthUser, Ticket } from "../types/ticket";
import AppHeader from "./AppHeader";

interface StaffAppProps {
  user: AuthUser;
  onLogout: () => void;
}

function StaffApp({ user, onLogout }: StaffAppProps) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string>("");
  const [filter, setFilter] = useState("ALL");
  const [sort, setSort] = useState<"urgency" | "date" | "status">("urgency");
  const [query, setQuery] = useState<string>("");

  useEffect(() => {
    const loadTickets = async () => {
      try {
        setLoading(true);
        setTickets(await fetchTickets(user.token));
      } catch {
        setApiError("Could not connect to server.");
      } finally {
        setLoading(false);
      }
    };
    loadTickets();
  }, [user.token]);

  const handleStatusChange = async (ticket: Ticket, status: Ticket["status"]) => {
    setApiError("");
    const updated = await updateTicketStatus(ticket.id, status, user.token);
    if (updated) {
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } else {
      setApiError(`Could not update ticket #${ticket.id}. Please try again.`);
    }
  };

  // Sorting
  const getSorted = (ticketArray: Ticket[]): Ticket[] => {
    if (sort === "urgency") return sortByUrgency(ticketArray);
    if (sort === "date") return sortByDate(ticketArray);
    if (sort === "status") return sortByStatus(ticketArray);
    return ticketArray;
  };
  const searched = searchTickets(tickets, query);
  const filtered = filter === "ALL" ? searched : searched.filter((t) => t.urgency === filter);
  const visible = getSorted(filtered);
  const stats = getTicketStats(tickets);

  return (
    <div style={{ maxWidth: "640px", margin: "0 auto", padding: "20px", fontFamily: "sans-serif" }}>
      <AppHeader title="SmartDesk Staff" user={user} onLogout={onLogout} />

      {/* Stats row */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "20px" }}>
        {(["total", "unclassified", "high", "medium", "low"] as const).map((key) => (
          <div key={key} style={{ flex: 1, background: "#f1f5f9", padding: "12px", borderRadius: "8px", textAlign: "center" }}>
            <div style={{ fontSize: "22px", fontWeight: "bold" }}>{stats[key]}</div>
            <div style={{ fontSize: "12px", color: "#6b7280" }}>{key.toUpperCase()}</div>
          </div>
        ))}
      </div>

      {/* Search bar */}
      <div style={{ marginBottom: "16px" }}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, issue, or ticket ID"
          style={{
            width: "100%", padding: "10px 14px", borderRadius: "8px",
            border: "1px solid #d1d5db", fontSize: "14px", boxSizing: "border-box" as const,
          }}
        />
        {query && (
          <div style={{ fontSize: "12px", color: "#6b7280", marginTop: "6px" }}>
            {visible.length} ticket{visible.length !== 1 ? "s" : ""} found for "{query}"
          </div>
        )}
      </div>

      {/* Filter buttons */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px", flexWrap: "wrap" }}>
        {["ALL", "UNCLASSIFIED", "HIGH", "MEDIUM", "LOW"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: "6px 14px", borderRadius: "20px", border: "1px solid #ccc",
              background: filter === f ? "#1d4ed8" : "white", color: filter === f ? "white" : "#374151",
              cursor: "pointer",
            }}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Sort buttons */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px", alignItems: "center" }}>
        <span style={{ fontSize: "13px", color: "#6b7280" }}>Sort:</span>
        {(["urgency", "date", "status"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSort(s)}
            style={{
              padding: "5px 12px", borderRadius: "20px",
              border: "1px solid #ccc", fontSize: "12px",
              background: sort === s ? "#1d4ed8" : "white",
              color: sort === s ? "white" : "#374151",
              cursor: "pointer",
            }}
          >
            {s === "urgency" ? "By urgency" : s === "date" ? "By date" : "By status"}
          </button>
        ))}
      </div>

      {/* API error state */}
      {apiError && (
        <div style={{ background: "#fef2f2", border: "1px solid #fca5a5",
          borderRadius: "8px", padding: "12px", marginBottom: "16px",
          color: "#b91c1c", fontSize: "14px" }}>
          {apiError}
        </div>
      )}

      {loading ? <p style={{ color: "#6b7280" }}>Loading tickets…</p>
        : <TicketList tickets={visible} viewer="staff" onStatusChange={handleStatusChange} />}
    </div>
  );
}

export default StaffApp;
