// Story for TicketCard
// Shows the component with different ticket data
import type {Meta ,StoryObj} from "@storybook/react"
import TicketCard from "./TicketCard"
import type { Ticket } from "../types/ticket"

 // Meta tells Storybook: which component is this, what is its title
 const meta: Meta<typeof TicketCard> ={
         title: "SmartDesk/TicketCard",
         component: TicketCard,
        // To automatically generates a documentation page
         tags: ["autodocs"],
 };

export default meta;
type Story = StoryObj<typeof TicketCard>;

const raisedTicket: Ticket = {
    id: 10042,
    customer: "Lars Nielsen",
    email: "lars@example.com",
    subject: "Front wheel is making a grinding noise",
    status: "open",
    urgency: "HIGH",
    aiUrgency: "MEDIUM",
    urgencyRaisedByCustomer: true,
    category: "hardware",
    suggestedReply: "Sorry to hear about the noise. Please stop using the walker until we have checked it — we will contact you today.",
    createdAt: "2026-11-30T09:15:00.000Z",
};

// Staff view: suggested reply, "raised by customer" badge and status buttons.
export const Staff: Story = {
    args: {
        ticket: raisedTicket,
        viewer: "staff",
        onStatusChange: (ticket, status) => console.log("Status", ticket.id, status),
    },
};

// Customer view: only Processing / Completed, no internal suggested reply.
export const Customer: Story = {
    args: { ticket: raisedTicket, viewer: "customer" },
};

export const CustomerCompleted: Story = {
    args: { ticket: { ...raisedTicket, status: "completed" }, viewer: "customer" },
};
