import { Card } from "../../components/ui/Card";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { DeleteAccountSection } from "./DeleteAccountSection";

// Preference toggles (poster display, library view...) are added when they actually change something:
// see docs/DECISIONS.md S5. Showing switches that do nothing would be a fake feature.
export function SettingsPage() {
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
      <Card className="max-w-xl">
        <h2 className="mb-4 text-lg font-medium">Change password</h2>
        <ChangePasswordForm />
      </Card>
      <Card className="max-w-xl border-bad/40">
        <h2 className="mb-4 text-lg font-medium">Delete account</h2>
        <DeleteAccountSection />
      </Card>
    </div>
  );
}
