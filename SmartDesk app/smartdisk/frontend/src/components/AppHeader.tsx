// Shared top bar: title, who is signed in, sign-out, and optional extra buttons.
import type { ReactNode } from "react";
import type { AuthUser } from "../types/ticket";

interface AppHeaderProps {
  title: string;
  user: AuthUser;
  onLogout: () => void;
  children?: ReactNode;
}

function AppHeader({ title, user, onLogout, children }: AppHeaderProps) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
      marginBottom: "24px", gap: "12px", flexWrap: "wrap" }}>
      <div>
        <h1 style={{ margin: 0 }}>{title}</h1>
        <div style={{ fontSize: "13px", color: "#6b7280" }}>
          {user.isDemo
            ? `Demo mode · trying as ${user.role}`
            : `Signed in as ${user.name || user.email}`}
        </div>
      </div>
      <div style={{ display: "flex", gap: "8px" }}>
        {children}
        <button onClick={onLogout}
          style={{ padding: "6px 14px", borderRadius: "8px", border: "1px solid #d1d5db",
            background: "white", color: "#374151", cursor: "pointer" }}>
          Sign out
        </button>
      </div>
    </div>
  );
}

export default AppHeader;
