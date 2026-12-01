import { useState } from "react";
import LoginPage from "./components/LoginPage";
import StaffApp from "./components/StaffApp";
import CustomerApp from "./components/CustomerApp";
import type { AuthUser } from "./types/ticket";

// App only decides WHO is using SmartDesk:
//   not signed in → LoginPage (sign in, sign up, or one-click demo)
//   staff         → StaffApp (all tickets, status buttons)
//   customer      → CustomerApp (own complaints, complaint form)
// The server enforces the same rules — this split is just the UI.
function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const logout = () => setUser(null);

  if (!user) return <LoginPage onLogin={setUser} />;
  if (user.role === "staff") return <StaffApp user={user} onLogout={logout} />;
  return <CustomerApp user={user} onLogout={logout} />;
}

export default App;
