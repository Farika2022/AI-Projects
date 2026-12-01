// SmartDesk — ticket utilities
// All the core logic for creating, reading, and filtering
// tickets lives here. This keeps the logic in one place.
// When React needs to display tickets, it imports from here.
// When the .NET backend sends data back, this file processes it.
// ============================================================

import type { AuthUser, CustomerStats, Ticket, TicketStats, TicketSuggestion, Urgency } from "./src/types/ticket";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5056";
// --- VARIABLES ---
// CAPITALS = a global rule for the whole app.
const URGENCY_LEVELS = ["LOW", "MEDIUM", "HIGH"];

// WHY store this as a constant?
// The same limit is used in three places:
//   1. The React form (stops the user typing too much)
//   2. The .NET API (validates before saving)
//   3. The dashboard (truncates long subjects in the list)
// One number, defined once, used everywhere.
const MAX_SUBJECT_LENGTH = 500;

// The complaint form only asks the AI for a hint once there is enough text to judge.
// Same minimum as the .NET SuggestRequest validation.
const MIN_SUGGEST_LENGTH = 15;

// Urgency rank: a higher number = more urgent. Used to enforce
// "a customer may raise the AI's urgency but never lower it".
const URGENCY_RANK: Record<Urgency, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 };

// Can the customer pick `level`, given what the AI suggested?
// No AI suggestion (AI unavailable) = any level is allowed.
const canRaiseTo = (aiUrgency: Urgency | null, level: Urgency): boolean =>
  aiUrgency === null || URGENCY_RANK[level] >= URGENCY_RANK[aiUrgency];

// Customers only see two states. "open" (not picked up yet) also counts as Processing.
const customerStatusLabel = (ticket: Ticket): "Processing" | "Completed" =>
  ticket.status === "completed" ? "Completed" : "Processing";

// Customer dashboard numbers: Total | Processing | Completed.
const getCustomerStats = (ticketArray: Ticket[]): CustomerStats => {
  const completed = ticketArray.filter((t) => t.status === "completed").length;
  return { total: ticketArray.length, processing: ticketArray.length - completed, completed };
};

// Format check only — confirms the string looks like an email
// (something@something.tld), not that the address actually exists.
// Used by both LoginPage and TicketForm so the rule stays in one place.
const isValidEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// ── SAMPLE DATA — array of ticket objects ───────────────────
 
// WHY an array of objects?
// A variable holds ONE thing. An array holds MANY things.
// Each item in this array is a ticket object —
// exactly the shape the .NET backend will send back later.
// When we connect to the real database, we replace this
// array with a fetch() call. The rest of the code stays the same.
 
const tickets: Ticket[] = [
  {
    id: 10001,
    customer: "Lars Nielsen",
    email: "lars@example.com",
    subject: "Front wheel is making a grinding noise",
    status: "open",
    urgency: "HIGH",
    createdAt: "2026-07-10T08:23:00.000Z",
  },
  {
    id: 10002,
    customer: "Sofia Berg",
    email: "sofia@example.com",
    subject: "Invoice shows wrong VAT amount",
    status: "open",
    urgency: "LOW",
    createdAt: "2026-07-11T10:05:00.000Z",
  },
  {
    id: 10003,
    customer: "Mikkel Holm",
    email: "mikkel@example.com",
    subject: "Battery not charging past 40 percent",
    status: "completed",
    urgency: "MEDIUM",
    createdAt: "2026-07-12T14:30:00.000Z",
  },
  {
    id: 10004,
    customer: "Anna Dahl",
    email: "anna@example.com",
    subject: "App crashes on startup after update",
    status: "open",
    urgency: "HIGH",
    createdAt: "2026-07-13T09:15:00.000Z",
  },
  {
    id: 10005,
    customer: "Jonas Lund",
    email: "jonas@example.com",
    subject: "Armrest cushion is coming loose",
    status: "open",
    urgency: "LOW",
    createdAt: "2026-07-14T11:45:00.000Z",
  },
];
 
// --- FUNCTIONS ---
 
function createTicket(customerName: string, email: string, subject: string): Ticket{

// new Date() = right now as a Date object.
// .toISOString() = "2026-07-17T10:30:00.000Z"
// WHY ISO? PostgreSQL stores timestamps in this exact format.
// Using ISO from the start means zero conversion needed later
const ticketId = Math.floor(Math.random()* 90000)+10000;
const createdAt= new Date().toISOString() ;
return{
    id:ticketId,
    customer: customerName,
    email: email,
    subject: subject,
    status: "open",
    urgency: "UNCLASSIFIED", // the server classifies it
    createdAt: createdAt,
};
}


// Python AI service sends ticket to Claude API.
const getUrgencyLevel = (score: number): "LOW" | "MEDIUM" | "HIGH" =>{
    if (score >80)return "HIGH";
    if (score >40) return "MEDIUM";
    return "LOW";
};

// browser tab title, admin CSV export.
const formatTicketLabel =(ticket: Ticket): string =>{
    return "[" + ticket.urgency + "#" + ticket.id +"-"+ ticket.subject + "]";

};

// ── ARRAY METHODS ────────────────────────────────────────────
// These functions USE the tickets array.
// React components will import these to power the dashboard.
 
// Dashboard default view = open tickets only.
// Resolved tickets go to the archive view.
const getOpenTickets = (ticketArray: Ticket[]): Ticket[] => {
    return ticketArray.filter((ticket)=> ticket.status === "open");
};

// Dashboard filter buttons (HIGH / MEDIUM / LOW) call this.
const getTicketsByUrgency = (ticketArray: Ticket[], urgencyLevel: string): Ticket[] =>{
    return ticketArray.filter((ticket)=>ticket.urgency===urgencyLevel);
};

// map() loops through every item and TRANSFORMS it into
// something new. Returns a NEW array. Original unchanged.
// React calls this to turn ticket objects into label strings
const formatAllTickets= (ticketArray: Ticket[]): string[]=> {
    return ticketArray.map ((ticket)=>formatTicketLabel(ticket));
    // Each ticket object → becomes a formatted string label
};

// Dashboard header shows: Total | HIGH | MEDIUM | LOW | Open.
// All five numbers calculated in one call, returned as one object.
const getTicketStats=(ticketArray: Ticket[]): TicketStats=>{
    return{
        total: ticketArray.length,
        high: ticketArray.filter((t)=>t.urgency==="HIGH").length,
        medium: ticketArray.filter((t) => t.urgency === "MEDIUM").length,
        low:    ticketArray.filter((t) => t.urgency === "LOW").length,
        unclassified: ticketArray.filter((t) => t.urgency === "UNCLASSIFIED").length,
        open:   ticketArray.filter((t) => t.status === "open").length,

    };
};

// ------------- ASYNC Functions - talking to .NET backend -------------

//fetchTickets()
// async marks this functions as one that does something slow.
// must mark a function async before using await inside it 
// Without async , JS throws : "await is only valid in async functions"

const fetchTickets = async (token: string) : Promise<Ticket[]>  => {
  try {
    const response = await fetch(`${API_URL}/api/tickets`, {
  headers: { "Authorization": `Bearer ${token}` }
});
    
    if (!response.ok){
      throw new Error ("Server error:" + response.status);
    }
    const tickets = await response.json();
    return tickets;
  }
  catch (error){
    const message = error instanceof Error ? error.message : String(error);
    console.error("Failed to fetch tickets:", message);
    return[];
  }

}

// login()
// Shared by LoginPage (manual form) and App's auto-login on mount —
// one place for the fetch/parse logic instead of duplicating it.
// Throws AuthError on bad credentials (not worth retrying) so callers
// can tell that apart from a network failure (worth retrying).
class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const login = async (email: string, password: string): Promise<AuthUser> => {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    throw new AuthError("Invalid email or password", response.status);
  }
  // { token, name, email, role } — the role decides staff or customer view.
  return await response.json();
};

// demoLogin()
// "Try as customer / Try as staff" buttons. No password is sent or stored in the
// frontend — the server hands out a token for its demo account of that role.
// Throws AuthError for 4xx answers (e.g. 429 = too many tries), which are not worth retrying.
// The browser remembers its demo key per role, so clicking "Try as customer" again
// returns to the same demo customer and their complaints. Storage can be blocked
// (private window, cleared site data) — then the visitor just gets a fresh demo account.
const demoKeyStorage = (role: AuthUser["role"]) => `smartdesk-demo-key-${role}`;
const readDemoKey = (role: AuthUser["role"]): string | null => {
  try { return localStorage.getItem(demoKeyStorage(role)); } catch { return null; }
};
const saveDemoKey = (role: AuthUser["role"], key: string) => {
  try { localStorage.setItem(demoKeyStorage(role), key); } catch { /* not critical */ }
};

const demoLogin = async (role: AuthUser["role"]): Promise<AuthUser> => {
  const response = await fetch(`${API_URL}/api/auth/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role, demoKey: readDemoKey(role) }),
  });
  if (!response.ok) {
    const message = response.status === 429
      ? "Too many demo logins. Please wait a minute and try again."
      : "The demo account is not available right now.";
    throw new AuthError(message, response.status);
  }
  const user: AuthUser = await response.json();
  if (user.demoKey) saveDemoKey(role, user.demoKey);
  return user;
};

// register()
// Customer sign-up. Returns the same AuthUser as login, so the user is signed in right away.
// Throws AuthError with the server's message (e.g. email already taken).
const register = async (name: string, email: string, password: string): Promise<AuthUser> => {
  const response = await fetch(`${API_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const message = response.status === 409
      ? "An account with this email already exists"
      : data?.message ?? "Could not create the account. Check your details.";
    throw new AuthError(message, response.status);
  }
  return await response.json();
};

// suggestTicket()
// Live AI hint while the customer types. Returns null when the AI is unavailable
// (the server answers 204) or anything else goes wrong — the form then shows no hint.
const suggestTicket = async (text: string, token: string, signal?: AbortSignal): Promise<TicketSuggestion | null> => {
  try {
    const response = await fetch(`${API_URL}/api/tickets/suggest`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
      body: JSON.stringify({ text }),
      signal,
    });
    if (response.status !== 200) return null;
    return await response.json();
  } catch {
    return null;
  }
};

// fetchTicketsById()
// Clicking a ticket on the dashboard opens the detail view.
// We only need ONE ticket — not all of them.
// The .NET backend has a GET /api/tickets/:id endpoint for this.
const fetchTicketById = async (ticketId: number, token: string) => {
  try {
    const response = await fetch(`${API_URL}/api/tickets/${ticketId}`, {
      headers: { "Authorization": `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error("Ticket not found: " + ticketId);
    }

    const ticket = await response.json();
    return ticket;

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Failed to fetch ticket:", message);
    return null;
  }
};

//submitTicket
// GET = fetch data FROM the server (read only, no body).
// POST = send data TO the server (creates something new).
// The customer portal form calls this when submitted.
// It sends the ticket data to the .NET backend.
// The backend saves it to PostgreSQL and returns the saved ticket with a database ID.
const submitTicket = async (customerName: string, email: string, subject: string,
                            requestedUrgency: Urgency | null, token: string): Promise<Ticket | null>=>{
  try{

    // Only what the customer entered. The server sets id, status, urgency and owner.
    // requestedUrgency only counts if it is higher than the AI's — the server enforces that.
    const ticketData = { customer: customerName, email, subject, requestedUrgency };
    const response = await fetch (`${API_URL}/api/tickets`,{

      // Default fetch method is GET. Must explicitly set POST.
      method:"POST",

      //  Content-Type header: Tells the server- the body is JSON, not a form or plain text.
      // Without this header, the .NET backend cannot read the body.
      // Authorization: TicketsController is [Authorize] — every endpoint needs the JWT.
      headers:{
        "Content-Type":"application/json",
        "Authorization": `Bearer ${token}`,
      },
      // fetch() cannot send a JavaScript object directly over the network.
      // JSON.stringify converts { id: 1, customer: "Farika" }
      // into the string '{"id":1,"customer":"Farika"}'.
      // The server reads the string and converts it back to an object.
      body:JSON.stringify(ticketData),
    });

    if (!response.ok){
      throw new Error ("Submit failed:"+ response.status);
    }
     // The backend assigns a database ID (not our random one).
    // The frontend uses this real ID to show the confirmation screen:
    // "Your ticket #10042 has been submitted."
      const savedTicket  =await response.json();
      return savedTicket;
    }
    catch(error){
      const message = error instanceof Error ? error.message : String(error);
      console.error("Failed to submit ticket:", message);
      return null;
    }
  };

// updateTicketStatus()
// POST creates something new.
// PATCH updates part of an existing record — just the status field.
// PUT would replace the whole ticket. PATCH only touches what changed.

const updateTicketStatus = async (ticketId: number, newStatus: Ticket["status"], token: string): Promise<Ticket | null>=>{
  try{
    const response= await fetch (`${API_URL}/api/tickets/${ticketId}`, {
    method :"PATCH",
     headers:{
        "Content-Type":"application/json",
        "Authorization": `Bearer ${token}`,
      },
      body:JSON.stringify({status:newStatus}),
  });
  if (!response.ok){
    throw new Error("Update failed:" + response.status);
  }
  const updated = await response.json();
  return updated ;
}
  catch(error){
       const message = error instanceof Error ? error.message : String(error);
       console.log("Failed to update ticket:",message);
       return null;
  }
};
 
// ── TEST ASYNC FUNCTIONS ─────────────────────────────────────
// These will fail until the .NET backend is running.
// That is expected. The functions are correct.
// Uncomment and run once the backend is live on localhost:5000.
 
// console.log("── fetchTickets ──────────────────────────");
// fetchTickets().then(tickets => console.log("Fetched:", tickets.length));
 
// console.log("── submitTicket ──────────────────────────");
// submitTicket("Farika", "farika@test.com", "Test ticket", null, token)
//   .then(saved => console.log("Saved:", saved));

// -------------- SORTING --------------------
// BY URGENCY LEVEL
// UNCLASSIFIED sorts first — nobody knows yet whether it is a safety issue.
const urgencyOrder: Record<string, number> = {UNCLASSIFIED:0, HIGH:1, MEDIUM:2, LOW:3};
const sortByUrgency= (ticketArray:Ticket[]):Ticket[]=>{
return [...ticketArray].sort(
  (a,b) => urgencyOrder[a.urgency]- urgencyOrder[b.urgency]
);
};

//BY DATE
const sortByDate = (ticketArray: Ticket[]):Ticket[]=>{
  return [...ticketArray].sort(
    (a,b)=> new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
};

// By STATUS
// Not-yet-started first, then in progress, completed last.
const statusOrder: Record<Ticket["status"], number> = { open: 0, processing: 1, completed: 2 };
const sortByStatus= (ticketArray: Ticket[]):Ticket[]=>{
  return[...ticketArray].sort((a,b)=> statusOrder[a.status] - statusOrder[b.status]);
};

// ------------------ SEARCHING ---------------------
const searchTickets = (ticketArray: Ticket[],query:string): Ticket[]=>{
  //trim(): Remove accidental spaces the user typed.
  //toLowerCase(): Make search case-insensitive.
  const q = query.toLowerCase().trim();
  if (q==="") return ticketArray;
  return ticketArray.filter((ticket)=>
  ticket.customer.toLowerCase().includes(q) ||
  ticket.subject.toLowerCase().includes(q) ||
  ticket.id.toString().includes(q)
  );
};

// ------------- QUEUE AI TRIAGE PROCESSING -----------------
class TicketQueue{
  // private means only methods inside this class can touch queue.
  // External code cannot randomly push or splice items.
  private queue: Ticket[]=[];
  enqueue (ticket:Ticket):void{
    this.queue.push(ticket);
    console.log(`Ticket #${ticket.id} joined the queue. Position: ${this.queue.length}`);
  }
  dequeue ():Ticket | undefined{
    if (this.isEmpty()){
      console.log("Queue is empty - nothing to process.");
      return undefined;
    }
    const ticket = this.queue.shift();
    console.log (`processing ticket #${ticket?.id}- ${ticket?.subject}`);
    return ticket;
  }
  // peek() — look at the next ticket WITHOUT removing it
  peek():Ticket| undefined{
    return this.queue[0];
  }
  // isEmpty() — check if there is anything to process
  isEmpty(): boolean {
    return this.queue.length===0;
  } 
  // size — how many tickets are waiting
  get size(): number{
    return this.queue.length;
  }
  getAll():Ticket[]{
    return [...this.queue];
  }
}
export { tickets, createTicket, getOpenTickets, getTicketStats,
         formatAllTickets, getTicketsByUrgency,
         sortByUrgency, sortByDate, sortByStatus,
         searchTickets, TicketQueue, isValidEmail, API_URL,
         login, demoLogin, register, AuthError,
         fetchTickets, submitTicket, suggestTicket, updateTicketStatus,
         MAX_SUBJECT_LENGTH, MIN_SUGGEST_LENGTH, URGENCY_RANK, canRaiseTo,
         customerStatusLabel, getCustomerStats };