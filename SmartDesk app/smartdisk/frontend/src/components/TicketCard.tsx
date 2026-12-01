// TicketCards to display

import type { Ticket } from "../types/ticket";
import { customerStatusLabel } from "../../ticket-utils";

interface TicketCardProps {
  ticket: Ticket;
  // Staff see internal details and status buttons; customers see a simple status.
  viewer?: "staff" | "customer";
  // Staff only: called when a status button is clicked.
  onStatusChange?: (ticket: Ticket, status: Ticket["status"]) => void;
}

const urgencyColor = (urgency: Ticket["urgency"]) =>
  urgency === "UNCLASSIFIED" ? "#7c3aed" : urgency === "HIGH" ? "red" : urgency === "MEDIUM" ? "orange" : "green";

const staffStatusLabel: Record<Ticket["status"], string> = {
  open: "Open", processing: "Processing", completed: "Completed",
};

const pill = (text: string, color: string, background: string) => (
  <span style={{ fontSize: "12px", padding: "2px 8px", borderRadius: "999px", color, background, marginLeft: "8px" }}>
    {text}
  </span>
);

const smallButton = {
  padding: "5px 12px", borderRadius: "8px", border: "1px solid #d1d5db",
  background: "white", cursor: "pointer", fontSize: "12px",
};

// That is all a React component is — a function that returns UI.
  // React calls this function every time the ticket data changes.
function TicketCard({ticket, viewer = "staff", onStatusChange}: TicketCardProps){
const isStaff = viewer === "staff";
const statusText = isStaff ? staffStatusLabel[ticket.status] : customerStatusLabel(ticket);
const done = ticket.status === "completed";
return (
    <div style = {{border:"1px solid #ccc", padding: "12px", marginBottom:"8px",borderRadius:"8px"}}>
        {/* {} - we are putting JS inside HTML
            ticket.urgency is JS. The {} tells JSX: evaluate this. */}
   <span style = {{fontWeight:"bold",color:urgencyColor(ticket.urgency) }}>
    [{ticket.urgency}]
   </span>
   {pill(statusText, done ? "#15803d" : "#1d4ed8", done ? "#dcfce7" : "#dbeafe")}
   {isStaff && ticket.urgencyRaisedByCustomer && ticket.aiUrgency &&
     pill(`Raised by customer from ${ticket.aiUrgency}`, "#b45309", "#fef3c7")}
   <h3 style ={{margin:"4px 0"}}>{ticket.subject}</h3>
   <p style={{color:"#666", fontSize:"14px", margin:"4px 0"}}>
    {/* Staff need to know who wrote it; customers only ever see their own complaints. */}
    {isStaff && <>{ticket.customer}. </>}#{ticket.id}{ticket.category && <> · {ticket.category}</>}
    {" · "}{new Date(ticket.createdAt).toLocaleDateString()}
   </p>
   {/* The suggested reply is an internal draft for staff — customers never see it. */}
   {isStaff && ticket.suggestedReply && (
    <p style={{fontSize:"13px", color:"#374151", background:"#f8fafc", padding:"8px", borderRadius:"6px", margin:"6px 0 0"}}>
     <strong>Suggested reply:</strong> {ticket.suggestedReply}
    </p>
   )}
   {isStaff && onStatusChange && !done && (
    <div style={{display:"flex", gap:"8px", marginTop:"10px"}}>
      {ticket.status === "open" && (
        <button style={smallButton} onClick={() => onStatusChange(ticket, "processing")}>
          Start processing
        </button>
      )}
      <button style={{...smallButton, background:"#15803d", color:"white", border:"none"}}
        onClick={() => onStatusChange(ticket, "completed")}>
        Mark completed
      </button>
    </div>
   )}
    </div>
)
}

export default TicketCard;
