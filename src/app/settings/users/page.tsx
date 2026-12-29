import { AppShell } from "@/components/app-shell";
import { UsersWorkspace } from "@/components/users-workspace";
import { getDashboardData } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function UserSettingsPage() {
  const data = await getDashboardData({ roleHint: "admin" });
  if (!data) {
    return (
      <main className="pending-shell">
        <section className="card login-card" style={{ gridTemplateColumns: "1fr" }}>
          <div className="login-auth">
            <div className="eyebrow">Admin only</div>
            <h1>User mapping is limited to admin accounts.</h1>
            <p className="muted" style={{ marginTop: 12 }}>
              Ask an admin to map this login, or sign in with an admin account to update roles, Close IDs, and manager
              assignments.
            </p>
          </div>
        </section>
      </main>
    );
  }
  return (
    <AppShell
      user={data.currentUser}
      active="/settings/users"
      title="User access and role mapping"
      subtitle="Map OAuth users to app roles, Close rep IDs, active state, and manager visibility."
    >
      <UsersWorkspace data={data} />
    </AppShell>
  );
}
