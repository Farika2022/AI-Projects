// WHY a separate types file?
// Every component needs to know what a Ticket looks like.
// Define the shape once here — import it everywhere.
// If the shape ever changes, update ONE file.

export type Urgency = "LOW" | "MEDIUM" | "HIGH";

// Staff move a ticket open -> processing -> completed.
// Customers only see "Processing" (open or processing) and "Completed".
export type TicketStatus = "open" | "processing" | "completed";

export interface Ticket {
  id: number;
  customer: string;
  email: string;
  subject: string;
  status: TicketStatus;
  urgency: Urgency | "UNCLASSIFIED"; // UNCLASSIFIED = AI failed and the customer chose nothing
  createdAt: string;
  category?: string | null;       // set by the AI classifier
  suggestedReply?: string | null; // set by the AI classifier (staff only)
  aiUrgency?: Urgency | null;     // what the AI said, before any customer raise
  urgencyRaisedByCustomer?: boolean;
  customerUserId?: number | null;
}

export interface TicketStats {
  total: number;
  high: number;
  medium: number;
  low: number;
  unclassified: number;
  open: number;
}

// What the customer dashboard shows: their own tickets only.
export interface CustomerStats {
  total: number;
  processing: number;
  completed: number;
}

// Live AI hint while the customer types a complaint.
export interface TicketSuggestion {
  urgency: Urgency;
  category: string;
  tips: string[];
}

export type Role = "staff" | "customer";

// Returned by login and register.
export interface AuthUser {
  token: string;
  role: Role;
  name: string;  // empty for a new demo customer — they type it on the form
  email: string; // empty for demo customers (their account address is internal)
  isDemo?: boolean;
  demoKey?: string | null; // demo logins only: lets this browser resume its demo session
}
