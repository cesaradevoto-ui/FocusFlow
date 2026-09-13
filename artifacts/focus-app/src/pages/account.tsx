import { useState } from "react";
import { useClerk, useUser } from "@clerk/react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Palette, Settings, Shield, UserRound, UserCog } from "lucide-react";
import Shop from "@/pages/shop";
import SettingsPage from "@/pages/settings";
import Restrictions from "@/pages/restrictions";

function AccountInfo() {
  const { user } = useUser();
  const { openUserProfile } = useClerk();
  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "FocusFlow user";
  const email = user?.primaryEmailAddress?.emailAddress ?? "No email address";

  return (
    <Card className="mx-auto max-w-2xl border-border/50 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserCog className="h-5 w-5 text-primary" />
          Account information
        </CardTitle>
        <CardDescription>Review your signed-in identity and manage your Clerk account details.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-4">
          {user?.imageUrl ? (
            <img src={user.imageUrl} alt="" className="h-16 w-16 rounded-2xl object-cover" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-xl font-semibold text-primary">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{displayName}</p>
            <p className="truncate text-sm text-muted-foreground">{email}</p>
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-muted/30 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium">Manage your account</p>
            <p className="text-muted-foreground">Update your profile, email, password, and connected accounts.</p>
          </div>
          <Button variant="outline" onClick={() => openUserProfile()} className="shrink-0 rounded-xl">
            Manage account
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Account() {
  const [location, setLocation] = useLocation();
  const initialTab = location === "/settings"
    ? "settings"
    : location === "/restrictions"
      ? "restrictions"
      : location === "/shop"
        ? "cosmetics"
        : "cosmetics";
  const [activeTab, setActiveTab] = useState(initialTab);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    if (location !== "/account") setLocation("/account");
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
          <UserRound className="h-7 w-7 text-primary" />
          Account
        </h1>
        <p className="text-muted-foreground">
          Manage your rewards, preferences, restrictions, and account details.
        </p>
      </div>

      <div className="space-y-6">
        <div className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:grid-cols-4" role="tablist" aria-label="Account sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cosmetics"}
            onClick={() => handleTabChange("cosmetics")}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${activeTab === "cosmetics" ? "bg-background text-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Palette className="h-4 w-4" /> Cosmetics
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "settings"}
            onClick={() => handleTabChange("settings")}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${activeTab === "settings" ? "bg-background text-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Settings className="h-4 w-4" /> Settings
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "restrictions"}
            onClick={() => handleTabChange("restrictions")}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${activeTab === "restrictions" ? "bg-background text-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Shield className="h-4 w-4" /> Restrictions
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "info"}
            onClick={() => handleTabChange("info")}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${activeTab === "info" ? "bg-background text-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
          >
            <UserRound className="h-4 w-4" /> Account Info
          </button>
        </div>

        {activeTab === "cosmetics" && <Shop />}
        {activeTab === "settings" && <SettingsPage />}
        {activeTab === "restrictions" && <Restrictions />}
        {activeTab === "info" && <AccountInfo />}
      </div>
    </div>
  );
}