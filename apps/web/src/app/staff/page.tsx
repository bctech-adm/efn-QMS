"use client";
import { LoginGate } from "@/components/LoginGate";
import { StaffConsole } from "./StaffConsole";

export default function StaffPage() {
  return <LoginGate need="staff" title="Konsol staf">{(user, logout) => <StaffConsole user={user} onLogout={logout} />}</LoginGate>;
}
