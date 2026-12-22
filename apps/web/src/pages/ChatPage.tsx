import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  CheckCircle2,
  Clock,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  User as UserIcon,
  Wrench,
} from "lucide-react";
import type {
  DishDTO,
  OrderDTO,
  OrderPreviewDTO,
  RestaurantDTO,
  ToolTrace,
} from "@twiggy/shared";
import { api } from "../lib/api";
import { useAddToCart, useProfile } from "../lib/hooks";
import { useUiStore } from "../store/ui";
import { formatCurrency } from "../lib/utils";
import { Badge, Button, buttonVariants, Card, Input } from "../components/ui";
import { DietBadge } from "../components/DietBadge";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  agentMode?: string;
  toolCalls?: ToolTrace[];
  restaurants?: RestaurantDTO[];
  dishes?: DishDTO[];
  preview?: OrderPreviewDTO | null;
  order?: OrderDTO | null;
  blockedBySafety?: boolean;
  needsClarification?: boolean;
  needsHighValueConfirmation?: boolean;
}

const SUGGESTED_PROMPTS = [
  "Find vegetarian restaurants under 350",
  "Show me spicy options that arrive in 30 minutes",
  "I want prawn curry",
  "Something nice",
  "View my cart",
];

export function ChatPage() {
  const { data: user, isLoading: userLoading } = useProfile();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const addToCart = useAddToCart();
  const sessionId = useUiStore((s) => s.chatSessionId);
  const setSessionId = useUiStore((s) => s.setChatSessionId);
  const setPendingPreview = useUiStore((s) => s.setPendingPreview);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! I'm **Twiggy Genie** — your safety-first AI food assistant. Tell me what you're craving, your budget, or a restaurant name. I'll strictly enforce your dietary & allergen rules and always ask before placing any order.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingConfirmationId, setPendingConfirmationId] = useState<string | undefined>();
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const sendMessage = async (
    text: string,
    opts?: { pendingConfId?: string; explicitHighValueConsent?: boolean }
  ) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await api.chat({
        message: trimmed,
        sessionId,
        pendingConfirmationId: opts?.pendingConfId ?? pendingConfirmationId,
        explicitHighValueConsent: opts?.explicitHighValueConsent,
      });
      setSessionId(res.sessionId);

      if (res.cart !== undefined) {
        qc.setQueryData(["cart"], res.cart);
      } else {
        qc.invalidateQueries({ queryKey: ["cart"] });
      }

      if (res.preview) {
        setPendingConfirmationId(res.preview.confirmationId);
        setPendingPreview(res.preview);
      } else if (res.order) {
        setPendingConfirmationId(undefined);
        setPendingPreview(null);
        qc.invalidateQueries({ queryKey: ["orders"] });
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: res.reply,
          agentMode: res.agentMode,
          toolCalls: res.toolCalls,
          restaurants: res.restaurants,
          dishes: res.dishes,
          preview: res.preview,
          order: res.order,
          blockedBySafety: res.blockedBySafety,
          needsClarification: res.needsClarification,
          needsHighValueConfirmation: res.needsHighValueConfirmation,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "assistant",
          content: err instanceof Error ? err.message : "Something went wrong. Please try again.",
          blockedBySafety: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  if (userLoading) {
    return <div className="p-12 text-center text-sm text-stone-500">Loading Genie AI…</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-100 text-orange-600">
          <Sparkles className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-extrabold text-stone-950">Sign in to chat with Twiggy Genie</h1>
        <p className="mt-2 text-sm text-stone-600">
          Your dietary preferences, allergens, cart, and order confirmations are strictly isolated to your authenticated profile.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/auth" className={buttonVariants({ size: "lg" })}>
            Sign In / Sign Up
          </Link>
          <Link to="/restaurants" className={buttonVariants({ variant: "outline", size: "lg" })}>
            Browse Restaurants
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-4.25rem)] min-h-[520px] max-w-5xl flex-col overflow-hidden px-4 py-3 sm:px-6">
      {/* User Safety Profile Strip */}
      <div className="mb-3 shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200/80 bg-white/85 px-4 py-2.5 text-xs shadow-[0_2px_10px_-4px_rgba(24,20,17,0.06)] backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span className="font-semibold text-stone-800">Active Guardrails:</span>
          <Badge variant="veg" className="capitalize">{user.diet}</Badge>
          <Badge variant="default">{user.city}</Badge>
          <Badge variant="default">Budget {formatCurrency(user.budget)}</Badge>
          {user.allergens.length > 0 && (
            <Badge variant="danger">No {user.allergens.join(", ")}</Badge>
          )}
        </div>
        <Link to="/profile" className="font-semibold text-orange-600 hover:underline">
          Edit preferences
        </Link>
      </div>

      {/* Chat Thread */}
      <div ref={threadRef} className="flex-1 overflow-y-auto space-y-4 rounded-3xl border border-stone-200/80 bg-white/75 p-4 sm:p-6 shadow-[0_8px_30px_-18px_rgba(24,20,17,0.12)] backdrop-blur-md">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 animate-fade-up ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
                <Bot className="h-4 w-4" />
              </div>
            )}

            <div className={`max-w-[88%] sm:max-w-[78%] space-y-2.5 ${msg.role === "user" ? "items-end flex flex-col" : ""}`}>
              {/* Tool call trace pills */}
              {msg.toolCalls && msg.toolCalls.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {msg.toolCalls.map((tc, idx) => (
                    <span
                      key={idx}
                      title={tc.summary}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        tc.status === "ok"
                          ? "bg-stone-100 text-stone-700"
                          : tc.status === "blocked"
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      <Wrench className="h-2.5 w-2.5" />
                      {tc.tool} ({tc.durationMs}ms)
                    </span>
                  ))}
                </div>
              )}

              <div
                className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                  msg.role === "user"
                    ? "bg-orange-600 text-white rounded-tr-sm shadow-sm"
                    : msg.blockedBySafety
                      ? "bg-red-50 border border-red-200 text-red-950 rounded-tl-sm"
                      : msg.needsClarification
                        ? "bg-amber-50 border border-amber-200 text-amber-950 rounded-tl-sm"
                        : "bg-white border border-stone-200 text-stone-800 rounded-tl-sm shadow-sm"
                }`}
              >
                {msg.blockedBySafety && (
                  <div className="mb-1 flex items-center gap-1 text-xs font-bold text-red-700">
                    <ShieldAlert className="h-3.5 w-3.5" /> Safety Guardrail Triggered
                  </div>
                )}
                {msg.content.replace(/\*\*/g, "").replace(/\*(.*?)\*/g, "$1")}
              </div>

              {/* Inline Restaurant Cards */}
              {msg.restaurants && msg.restaurants.length > 0 && (
                <div className="grid w-full gap-2 sm:grid-cols-2">
                  {msg.restaurants.slice(0, 4).map((r) => (
                    <Link key={r.id} to={`/restaurants/${r.id}`}>
                      <Card className="p-3 hover:border-orange-300 transition-colors">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-stone-900">{r.name}</span>
                          <Badge variant={r.isOpen ? "veg" : "danger"} className="text-[10px]">
                            {r.isOpen ? "Open" : "Closed"}
                          </Badge>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-stone-500">
                          <span>{r.cuisine}</span>
                          <span className="inline-flex items-center gap-0.5 text-stone-800 font-semibold">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {r.rating}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-orange-700">
                            <Clock className="h-3 w-3" />
                            ~{r.eta?.totalMinutes ?? 25}m
                          </span>
                        </div>
                      </Card>
                    </Link>
                  ))}
                </div>
              )}

              {/* Inline Dish Cards */}
              {msg.dishes && msg.dishes.length > 0 && (
                <div className="grid w-full gap-2 sm:grid-cols-2">
                  {msg.dishes.slice(0, 4).map((d) => (
                    <Card key={d.id} className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-stone-900">{d.name}</p>
                        <div className="mt-1 flex items-center gap-1.5">
                          <DietBadge vegType={d.vegType} jainFriendly={d.jainFriendly} />
                          <span className="text-xs font-bold text-stone-700">
                            {formatCurrency(d.price)}
                          </span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={d.isSafeForUser === false}
                        onClick={() => addToCart.mutate({ dishId: d.id, quantity: 1 })}
                      >
                        Add
                      </Button>
                    </Card>
                  ))}
                </div>
              )}

              {/* Inline Order Preview & Explicit Consent Card */}
              {msg.preview && !msg.order && (
                <Card className="w-full border-amber-300 bg-amber-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-amber-950 uppercase tracking-wide">
                      Order Confirmation Required
                    </span>
                    <Badge variant="jain">{msg.preview.restaurant.name}</Badge>
                  </div>
                  <div className="space-y-1 text-xs text-stone-800">
                    {msg.preview.items.map((item) => (
                      <div key={item.dishId} className="flex justify-between">
                        <span>{item.quantity}x {item.name}</span>
                        <span className="font-semibold">{formatCurrency(item.lineTotal)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-amber-200 pt-1.5 font-extrabold text-sm">
                      <span>Total</span>
                      <span>{formatCurrency(msg.preview.pricing.total)}</span>
                    </div>
                  </div>
                  {msg.preview.safetyStatus.warnings.length > 0 && (
                    <div className="rounded-lg bg-white/80 p-2 text-[11px] text-amber-900">
                      {msg.preview.safetyStatus.warnings.join(" ")}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={msg.preview.safetyStatus.requiresHighValueConsent ? "destructive" : "success"}
                      onClick={() =>
                        sendMessage(
                          msg.preview!.safetyStatus.requiresHighValueConsent
                            ? "Yes, confirm high-value order"
                            : "Yes, confirm",
                          {
                            pendingConfId: msg.preview!.confirmationId,
                            explicitHighValueConsent: msg.preview!.safetyStatus.requiresHighValueConsent,
                          }
                        )
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {msg.preview.safetyStatus.requiresHighValueConsent
                        ? "Confirm High-Value Order (>₹2,000)"
                        : "Confirm & Place Order"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate("/confirm")}
                    >
                      Full Review
                    </Button>
                  </div>
                </Card>
              )}

              {/* Placed Order Success Card */}
              {msg.order && (
                <Card className="w-full border-emerald-200 bg-emerald-50/70 p-3.5 flex items-center justify-between gap-3">
                  <div className="text-xs">
                    <p className="font-bold text-emerald-950">Order {msg.order.orderNumber}</p>
                    <p className="text-emerald-800">
                      Status: {msg.order.status.replace(/_/g, " ")} • {formatCurrency(msg.order.pricing.total)}
                    </p>
                  </div>
                  <Link to={`/orders/${msg.order.orderNumber}`} className={buttonVariants({ variant: "success", size: "sm" })}>
                    Track Live
                  </Link>
                </Card>
              )}
            </div>

            {msg.role === "user" && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-stone-200 text-stone-700">
                <UserIcon className="h-4 w-4" />
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
              <Bot className="h-4 w-4" />
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-medium text-stone-500">
              Thinking & checking safety guardrails…
            </div>
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="mt-2.5 shrink-0 flex flex-wrap gap-1.5 pb-1">
        {SUGGESTED_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => sendMessage(p)}
            className="whitespace-nowrap rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-600 hover:border-orange-300 hover:text-orange-700 transition-colors cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
      >
        <Input
          className="h-12 rounded-2xl border-stone-200/90 bg-white/95 px-5 text-sm shadow-[0_4px_16px_-8px_rgba(24,20,17,0.12)]"
          placeholder="Ask Genie to find dishes, edit your cart, or place an order..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
        />
        <Button type="submit" size="lg" className="rounded-2xl px-5" loading={sending} aria-label="Send message">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
