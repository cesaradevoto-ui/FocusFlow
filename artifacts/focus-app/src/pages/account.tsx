import { UserRound } from "lucide-react";
import Shop from "@/pages/shop";
import SettingsPage from "@/pages/settings";
import Restrictions from "@/pages/restrictions";

export default function Account() {
  return (
    <div className="space-y-12">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
          <UserRound className="h-7 w-7 text-primary" />
          Account
        </h1>
        <p className="text-muted-foreground">
          Manage your rewards, themes, music, restrictions, and FocusFlow preferences.
        </p>
      </div>

      <Shop />
      <SettingsPage />
      <Restrictions />
    </div>
  );
}