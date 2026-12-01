import type {Meta, StoryObj} from "@storybook/react";
import ComplaintForm from "./ComplaintForm";

const meta : Meta <typeof ComplaintForm>={
    title: "SmartDesk/ComplaintForm",
    component: ComplaintForm,
    tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof ComplaintForm>;

// Name and email come pre-filled from the signed-in customer.
// Without a running backend the AI hint shows "not available" — that is the fallback state.
export const Default: Story = {
    args:{
        user: { token: "storybook", role: "customer", name: "Lars Nielsen", email: "lars@example.com" },
        onDone: (saved) => console.log("Done", saved),
        onCancel: () => console.log("Cancelled"),
    },
};
