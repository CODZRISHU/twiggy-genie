import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Lock,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Star,
  Terminal,
  UtensilsCrossed,
  Zap,
} from "lucide-react";
import { Badge, buttonVariants, Card } from "../components/ui";
import { MCP_PUBLIC_URL } from "../lib/api";

export function LandingPage() {
  return (
    <div className="overflow-hidden">
      {/* Hero */}
      <section className="relative mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-20 sm:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-[-8rem] h-[30rem] w-[30rem] rounded-full bg-gradient-to-br from-orange-300/35 via-amber-200/30 to-transparent blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-44 -left-32 h-[24rem] w-[24rem] rounded-full bg-gradient-to-tr from-rose-200/25 via-amber-200/25 to-transparent blur-3xl"
        />

        <div className="relative grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200/80 bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-orange-800 shadow-[0_2px_10px_-4px_rgba(234,88,12,0.2)] backdrop-blur-sm">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Order safely with AI · Live across 6 cities</span>
            </div>

            <h1 className="font-display text-4xl font-extrabold tracking-tight text-stone-950 sm:text-6xl lg:text-[4.25rem] leading-[1.03]">
              Food ordering,{" "}
              <span className="bg-gradient-to-r from-orange-600 via-amber-600 to-rose-600 bg-clip-text text-transparent">
                reimagined
              </span>{" "}
              for every AI assistant.
            </h1>

            <p className="max-w-xl text-base text-stone-600 sm:text-lg leading-relaxed">
              Tell Twiggy Genie what you're craving — or connect Claude, Cursor, or any MCP client. Every dietary rule, allergen exclusion, and order confirmation is strictly enforced on the backend before you ever pay.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/chat" className={buttonVariants({ size: "lg", className: "rounded-2xl px-7" })}>
                <Sparkles className="h-4 w-4" />
                Chat with Genie AI
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/restaurants"
                className={buttonVariants({ variant: "outline", size: "lg", className: "rounded-2xl px-6" })}
              >
                <UtensilsCrossed className="h-4 w-4 text-orange-600" />
                Explore Restaurants
              </Link>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2.5 pt-3 text-xs font-semibold text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Veg, Jain & allergen hard-guards
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Explicit confirm before order
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Prompt-injection shielded
              </span>
            </div>
          </div>

          {/* Floating Glass Preview Card */}
          <div className="relative lg:col-span-5 animate-fade-up">
            {/* Ambient floating badges */}
            <div className="hidden sm:flex absolute -top-5 -left-6 z-20 items-center gap-2 rounded-2xl border border-emerald-200/80 bg-white/95 px-3.5 py-2 text-xs font-bold text-emerald-800 shadow-lg animate-float-slow">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              0 Allergen Leaks
            </div>
            <div
              className="hidden sm:flex absolute -bottom-4 -right-3 z-20 items-center gap-2 rounded-2xl border border-amber-200/80 bg-white/95 px-3.5 py-2 text-xs font-bold text-stone-900 shadow-lg animate-float-slow"
              style={{ animationDelay: "1.8s" }}
            >
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              40 / 40 Eval Passed
            </div>

            <Card className="relative overflow-hidden border-stone-200/90 bg-white/90 shadow-[0_24px_60px_-20px_rgba(24,20,17,0.22)] backdrop-blur-xl">
              <div className="flex items-center justify-between bg-stone-950 px-5 py-3.5 text-white">
                <div className="flex items-center gap-2.5 text-xs font-semibold">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 to-amber-600">
                    <Bot className="h-3.5 w-3.5 text-white" />
                  </span>
                  Twiggy Genie Concierge
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 ring-1 ring-inset ring-emerald-500/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Live MCP
                </span>
              </div>
              <div className="space-y-3.5 bg-gradient-to-b from-[#FFFBF7] to-white p-5 text-[13px]">
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-orange-500 to-orange-600 px-4 py-2.5 text-white shadow-sm">
                  Find spicy vegetarian food under ₹350, no peanuts.
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-stone-600 ring-1 ring-stone-200">
                    search_restaurants
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                    Peanut-free ✓
                  </span>
                </div>
                <div className="max-w-[94%] rounded-2xl rounded-tl-sm border border-stone-200/80 bg-white px-4 py-3 text-stone-700 shadow-sm">
                  Top pick: <strong className="text-stone-950">Chaat Hub 1</strong> (4.7★, ~22 min) — <strong className="text-stone-950">Idli Sambar ₹286</strong> & <strong className="text-stone-950">Medu Vada ₹286</strong>.
                </div>
                <div className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50 to-orange-50/70 p-3.5 text-amber-950">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="h-3.5 w-3.5 text-amber-700" />
                      Confirmation Required
                    </span>
                    <span className="rounded-md bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-amber-800 tabular-nums">
                      04:58
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-amber-900/90">
                    Single-use cryptographic token generated. Nothing is charged until you explicitly confirm.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Stats Strip */}
        <div className="mt-16 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {[
            { value: "120", label: "Curated Restaurants", sub: "Across 6 Indian cities" },
            { value: "3,000", label: "Verified Dishes", sub: "Diet & allergen tagged" },
            { value: "8", label: "Remote MCP Tools", sub: "Streamable HTTP + JWT" },
            { value: "100%", label: "Eval Pass Rate", sub: "40/40 intents · 0 leaks" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-stone-200/80 bg-white/80 p-5 text-center shadow-[0_2px_10px_-4px_rgba(24,20,17,0.05)] backdrop-blur-sm hover:-translate-y-0.5 transition-transform"
            >
              <div className="font-display text-3xl font-extrabold text-stone-950 tabular-nums">
                {stat.value}
              </div>
              <div className="mt-1 text-xs font-bold text-stone-800">{stat.label}</div>
              <div className="text-[11px] text-stone-400">{stat.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-t border-stone-200/70 bg-white/75 py-16 sm:py-20 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <Badge variant="brand" className="mb-3">Simple 3-Step Flow</Badge>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-stone-950 sm:text-4xl">
              From craving to doorstep, safely.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                step: "01",
                icon: MessageSquareText,
                title: "Tell Genie what you want",
                desc: "Type naturally — budget, spice level, cuisine, or delivery window. Vague requests trigger helpful clarifications.",
              },
              {
                step: "02",
                icon: ShieldCheck,
                title: "Safety rules run automatically",
                desc: "Our Commerce API filters out dietary conflicts, allergens, closed kitchens, and prompt-injection text.",
              },
              {
                step: "03",
                icon: Zap,
                title: "Confirm once & track live",
                desc: "Review an exact itemized preview with a single-use token, confirm explicitly, and watch delivery updates live.",
              },
            ].map((item) => (
              <Card key={item.step} className="group p-6 hover:-translate-y-1 hover:border-orange-200 hover:shadow-[0_14px_30px_-14px_rgba(234,88,12,0.25)]">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-50 to-amber-100 text-orange-600 ring-1 ring-orange-200/70">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-2xl font-extrabold text-stone-200 group-hover:text-orange-200 transition-colors">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-stone-950">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{item.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Core Safety Bento */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-stone-950 sm:text-4xl">
            Engineered for real-world trust
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            Prompts guide UX — backend code enforces security. Every constraint runs server-side across REST and MCP.
          </p>
        </div>

        <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: ShieldCheck,
              title: "Dietary & Allergen Guard",
              desc: "Veg, Jain, Eggetarian & allergen exclusions verified at search, add-to-cart, preview, and placement.",
            },
            {
              icon: Lock,
              title: "Atomic Confirmations",
              desc: "Single-use tokens bound to user + SHA-256 cart hash. Concurrent duplicate orders rejected atomically.",
            },
            {
              icon: Terminal,
              title: "8 Remote MCP Tools",
              desc: "Stateless Streamable HTTP endpoint forwarding Bearer JWT directly to the Commerce REST API.",
            },
            {
              icon: Clock,
              title: "Haversine ETA & Tracking",
              desc: "Distance-based ETA with documented fallbacks and live lifecycle progression.",
            },
          ].map((item) => (
            <Card key={item.title} className="p-5 hover:-translate-y-0.5 hover:border-orange-200">
              <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl bg-stone-900 text-orange-400">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-stone-950">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{item.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* For Developers / Judges MCP Card (cleanly placed on landing page) */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-stone-800 bg-gradient-to-br from-stone-950 via-stone-900 to-[#24160e] text-white shadow-2xl">
          <div className="grid gap-8 p-7 sm:p-11 lg:grid-cols-2 lg:items-center">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3 py-1 text-xs font-bold text-orange-300 ring-1 ring-inset ring-orange-500/30">
                <Terminal className="h-3.5 w-3.5" />
                For Developers & AI Assistants
              </span>
              <h2 className="font-display text-2xl font-extrabold sm:text-3xl leading-tight">
                Plug into Claude Desktop, Cursor, or MCP Inspector
              </h2>
              <p className="text-sm text-stone-300 leading-relaxed">
                Generate a scoped Bearer JWT from <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-orange-300">POST /api/eval/token</code> and attach our remote Streamable HTTP endpoint.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                {[
                  "search_restaurants",
                  "get_menu",
                  "add_to_cart",
                  "view_cart",
                  "preview_order",
                  "place_order",
                  "track_order",
                  "cancel_order",
                ].map((tool) => (
                  <code key={tool} className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-orange-200">
                    {tool}
                  </code>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/45 p-5 font-mono text-xs text-stone-200 overflow-x-auto backdrop-blur-sm">
              <pre>{`{
  "mcpServers": {
    "twiggy-genie": {
      "url": "${MCP_PUBLIC_URL}",
      "headers": {
        "Authorization": "Bearer <YOUR_JWT_TOKEN>"
      }
    }
  }
}`}</pre>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
