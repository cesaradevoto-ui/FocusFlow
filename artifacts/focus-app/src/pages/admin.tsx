import { useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck, Coins, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useCoins } from "@/contexts/coins";

export default function Admin() {
  const { refreshCoins } = useCoins();
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [trashStatus, setTrashStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [trashMessage, setTrashMessage] = useState("");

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

  const handleTrash = async () => {
    setTrashStatus("loading");
    setTrashMessage("");

    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/admin/trash`.replace(/\/{2,}/g, "/"), {
        method: "POST",
      });

      if (res.ok) {
        setTrashStatus("success");
        setTrashMessage("All coins have been wiped.");
        refreshCoins();
      } else {
        setTrashStatus("error");
        setTrashMessage("Could not wipe coins. Try again.");
      }
    } catch {
      setTrashStatus("error");
      setTrashMessage("Could not reach the server. Try again.");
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
              {status === "loading" ? "Unlocking…" : "Unlock"}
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

      <Card className="border-destructive/40 shadow-sm">
        <CardContent className="p-6 space-y-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-destructive">Danger Zone</p>
            <p className="text-xs text-muted-foreground">This action cannot be undone.</p>
          </div>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="destructive"
                className="w-full gap-2"
                disabled={trashStatus === "loading"}
              >
                <Trash2 className="h-4 w-4" />
                {trashStatus === "loading" ? "Wiping…" : "Trash"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Wipe all coins?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will set your coin balance to zero. You cannot undo this.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleTrash}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Yes, wipe my coins
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {trashStatus === "success" && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-sm text-center font-medium text-destructive"
            >
              🗑️ {trashMessage}
            </motion.p>
          )}
          {trashStatus === "error" && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-sm text-center font-medium text-destructive"
            >
              {trashMessage}
            </motion.p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
