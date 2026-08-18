import { useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck, Coins } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCoins } from "@/contexts/coins";

export default function Admin() {
  const { refreshCoins } = useCoins();
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    setMessage("");

    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/admin/award`.replace(/\/{2,}/g, "/"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (res.ok) {
        const data = await res.json();
        setStatus("success");
        setMessage(`+${data.awarded} coins added to your balance!`);
        setPassword("");
        refreshCoins();
      } else {
        const data = await res.json();
        setStatus("error");
        setMessage(data.error ?? "Something went wrong.");
      }
    } catch {
      setStatus("error");
      setMessage("Could not reach the server. Try again.");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-sm mx-auto space-y-8 pt-4"
    >
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2">
          <ShieldCheck className="h-7 w-7 text-primary" /> Admin
        </h1>
        <p className="text-muted-foreground">Enter the admin password to award coins.</p>
      </div>

      <Card className="border-border/50 shadow-sm">
        <CardContent className="p-6 space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="text-sm font-medium">
                Password
              </label>
              <Input
                id="admin-password"
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (status !== "idle") setStatus("idle");
                }}
                autoComplete="off"
              />
            </div>

            <Button type="submit" className="w-full gap-2" disabled={!password || status === "loading"}>
              <Coins className="h-4 w-4" />
              {status === "loading" ? "Awarding…" : "Award 1,000 coins"}
            </Button>
          </form>

          {status === "success" && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-sm text-center font-medium text-emerald-600 dark:text-emerald-400"
            >
              🎉 {message}
            </motion.p>
          )}
          {status === "error" && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-sm text-center font-medium text-destructive"
            >
              {message}
            </motion.p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
