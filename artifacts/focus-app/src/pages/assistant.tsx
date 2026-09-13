import React, {
  useState,
  useEffect,
  useRef,
  FormEvent,
  KeyboardEvent,
} from "react";
import { useAuth } from "@clerk/react";
import { useSendAssistantMessage } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, AlertCircle, Bot, User, Trash2 } from "lucide-react";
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type Message = {
  role: "user" | "assistant";
  content: string;
};

const SUGGESTED_PROMPTS = [
  "Show me my incomplete tasks and help me prioritize them.",
  "Add a high-priority task for tomorrow.",
  "Schedule a deep work block on weekday mornings.",
];

export default function AssistantPage() {
  const { userId } = useAuth();

  if (!userId) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">
          Please sign in to use the assistant.
        </p>
      </div>
    );
  }

  return <AssistantChat key={userId} userId={userId} />;
}

function AssistantChat({ userId }: { userId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [storageError, setStorageError] = useState<string | null>(null);
  const [hasInitialized, setHasInitialized] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sendingRef = useRef(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const sendAssistantMessage = useSendAssistantMessage();

  useEffect(() => {
    const key = `focusflow_assistant_messages_${userId}`;
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every((message) =>
          message && (message.role === "user" || message.role === "assistant") &&
          typeof message.content === "string" && message.content.length <= 100000
        )) {
          setMessages(parsed.slice(-60));
        } else {
          throw new Error("Invalid chat history");
        }
      }
    } catch (err) {
      console.error("Failed to parse saved assistant messages", err);
      setStorageError(
        "Could not load your previous chat history. The data might be corrupted.",
      );
    } finally {
      setHasInitialized(true);
    }
  }, [userId]);

  useEffect(() => {
    if (!hasInitialized) return;
    const key = `focusflow_assistant_messages_${userId}`;
    try {
      localStorage.setItem(key, JSON.stringify(messages.slice(-60)));
    } catch (err) {
      console.error("Failed to save assistant messages", err);
      setStorageError(
        "Could not save your chat history to this device. You may be out of storage space.",
      );
    }
  }, [messages, userId, hasInitialized]);

  useEffect(() => {
    if (scrollRef.current) {
      // Ensure scrolling happens after DOM update
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      });
    }
  }, [messages, sendAssistantMessage.isPending]);

  const handleSend = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > 4000 || sendingRef.current || !hasInitialized) return;
    sendingRef.current = true;

    const newMessages = [
      ...messages,
      { role: "user" as const, content: trimmed },
    ];
    setMessages(newMessages);
    setInput("");

    // Cap at 30 messages, max content 20000
    const messagesToSend: Message[] = [];
    let totalLength = 0;

    // Traverse backwards to keep the most recent messages that fit the limit
    for (let i = newMessages.length - 1; i >= 0; i--) {
      const msg = newMessages[i];
      if (totalLength + msg.content.length > 20000) {
        break;
      }
      messagesToSend.unshift(msg);
      totalLength += msg.content.length;
    }

    if (messagesToSend.length > 30) {
      messagesToSend.splice(0, messagesToSend.length - 30);
    }

    try {
      const response = await sendAssistantMessage.mutateAsync({
        data: { messages: messagesToSend },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tasks"] }),
        queryClient.invalidateQueries({ queryKey: ["today-tasks"] }),
        queryClient.invalidateQueries({ queryKey: ["today-stats"] }),
        queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] }),
      ]);
      setMessages((prev) => [
        ...prev,
        { role: "assistant" as const, content: response.content },
      ].slice(-60));
    } catch (error) {
      // Revert input and show error so user can retry
      setInput(trimmed);
      setMessages((prev) => prev.filter((_, i) => i !== prev.length - 1));
      toast({
        title: "Failed to send message",
        description: error && typeof error === "object" && "data" in error &&
          error.data && typeof error.data === "object" && "error" in error.data &&
          typeof error.data.error === "string"
          ? error.data.error : "There was an error communicating with the assistant. Please try again.",
        variant: "destructive",
      });
    } finally {
      sendingRef.current = false;
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleSend(input);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(input);
    }
  };

  const clearChat = () => {
    if (sendingRef.current) return;
    setMessages([]);
    toast({
      title: "Chat cleared",
      description: "Your conversation history has been reset.",
    });
  };

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-[560px] md:h-dvh flex-col">
      <div className="flex items-center justify-between px-4 py-4 md:px-8 md:pb-6 md:pt-20">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Focus Assistant</h1>
          <p className="text-muted-foreground text-sm">
            Ask for advice or let the assistant update your tasks and schedule.
          </p>
        </div>
        {messages.length > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2" disabled={sendAssistantMessage.isPending}>
                <Trash2 className="h-4 w-4" />
                Clear Chat
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete
                  your current conversation history from this device.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={clearChat}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Yes, clear chat
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      {storageError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Storage Error</AlertTitle>
          <AlertDescription>{storageError}</AlertDescription>
        </Alert>
      )}

      <div className="flex-1 flex min-h-0 flex-col overflow-hidden border-y border-border bg-card">
        <div className="bg-muted/40 p-3 border-b border-border text-xs text-muted-foreground text-center">
          History is saved locally on this device. The AI may make mistakes.
          Deleting tasks or schedule blocks always requires your confirmation.
        </div>

        <div
          ref={scrollRef}
           className="flex-1 overflow-y-auto p-4 md:px-8 md:py-6 space-y-6"
        >
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center space-y-6 animate-in fade-in duration-500">
              <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-2">
                <Bot className="h-8 w-8" />
              </div>
              <div className="space-y-2 max-w-md">
                <h2 className="text-xl font-semibold">
                  How can I help you focus today?
                </h2>
                <p className="text-muted-foreground">
                  I can help plan your day and directly manage your FocusFlow
                  tasks and recurring schedule blocks.
                </p>
              </div>
              <div className="flex flex-col gap-2 w-full max-w-md">
                {SUGGESTED_PROMPTS.map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => handleSend(prompt)}
                    className="text-left px-4 py-3 rounded-xl border border-border bg-card hover:bg-accent hover:text-accent-foreground transition-colors text-sm"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-4 ${
                  msg.role === "user" ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div
                  className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground border border-border"
                  }`}
                >
                  {msg.role === "user" ? (
                    <User className="h-4 w-4" />
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                </div>
                <div
                  className={`flex max-w-[80%] flex-col gap-2 ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`rounded-2xl px-4 py-2.5 text-sm ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground rounded-tr-sm"
                        : "bg-muted text-foreground border border-border rounded-tl-sm"
                    }`}
                    style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                  >
                    {msg.content}
                  </div>
                </div>
              </div>
            ))
          )}

          {sendAssistantMessage.isPending && (
            <div className="flex gap-4 flex-row">
              <div className="h-8 w-8 shrink-0 rounded-full bg-muted text-muted-foreground border border-border flex items-center justify-center">
                <Bot className="h-4 w-4" />
              </div>
              <div className="bg-muted text-foreground border border-border rounded-2xl rounded-tl-sm px-4 py-3 text-sm flex items-center gap-1.5">
                <div
                  className="h-2 w-2 rounded-full bg-foreground/40 animate-bounce"
                  style={{ animationDelay: "0ms" }}
                />
                <div
                  className="h-2 w-2 rounded-full bg-foreground/40 animate-bounce"
                  style={{ animationDelay: "150ms" }}
                />
                <div
                  className="h-2 w-2 rounded-full bg-foreground/40 animate-bounce"
                  style={{ animationDelay: "300ms" }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-border bg-card">
          <form
            onSubmit={onSubmit}
            className="flex items-end gap-2 w-full relative"
          >
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask the assistant..."
              className="min-h-[60px] max-h-[200px] resize-none pb-12 pr-12 rounded-xl"
              maxLength={4000}
              disabled={sendAssistantMessage.isPending}
            />
            <div className="absolute bottom-3 right-3 flex items-center gap-2">
              <span className="text-xs text-muted-foreground/60 select-none">
                {input.length}/4000
              </span>
              <Button
                type="submit"
                size="icon"
                className="h-8 w-8 rounded-lg"
                disabled={!input.trim() || sendAssistantMessage.isPending}
              >
                <Send className="h-4 w-4" />
                <span className="sr-only">Send message</span>
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
