"use client";
import { LoginGate } from "@/components/LoginGate";
import { AdminPanel } from "./AdminPanel";

export default function AdminPage() {
  return <LoginGate need="admin" title="Admin">{(user, logout) => <AdminPanel user={user} onLogout={logout} />}</LoginGate>;
}
