import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Sparkles,
  Terminal,
  UtensilsCrossed,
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
          className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-orange-200/40 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-40 -left-24 h-80 w-80 rounded-full bg-amber-200/35 blur-3xl"
        />

        <div className="relative grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-6">
            <Badge variant="brand" className="px-3 py-1 text-xs flex-wrap">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Streamable HTTP MCP</span>
              <span className="hidden sm:inline">• 120 Restaurants • 3,000 Dishes</span>
            </Badge>

            <h1 className="text-4xl font-extrabold tracking-tight text-stone-950 sm:text-5xl lg:text-6xl leading-[1.08]">
              Order food from <span className="text-orange-600">any AI assistant</span> over MCP.
            </h1>

            <p className="max-w-xl text-base text-stone-600 sm:text-lg leading-relaxed">
              Twiggy Genie pairs a hardened Commerce REST API, an authenticated remote MCP server, and a safety-first AI agent. Strict dietary rules, allergen blocking, prompt-injection defense, and atomic single-use order confirmations — enforced in the backend.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/chat" className={buttonVariants({ size: "lg" })}>
                Try Genie AI
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/restaurants" className={buttonVariants({ variant: "outline", size: "lg" })}>
                <UtensilsCrossed className="h-4 w-4" />
                Browse 120 Restaurants
              </Link>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-3 text-xs font-medium text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Diet & allergen hard-guards
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Confirmation required before ordering
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Prompt-injection resilient
              </span>
            </div>
          </div>

          {/* Interactive-style Preview Card */}
          <div className="lg:col-span-5">
            <Card className="overflow-hidden border-stone-200/90 shadow-xl shadow-orange-950/5">
              <div className="flex items-center justify-between border-b border-stone-100 bg-stone-900 px-4 py-3 text-white">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Bot className="h-4 w-4 text-orange-400" />
                  Twiggy Genie • Live Flow
                </div>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  MCP Authenticated
                </span>
              </div>
              <div className="space-y-3 bg-[#FFFBF7] p-4 text-xs">
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-orange-600 px-3.5 py-2.5 text-white shadow-sm">
                  Find vegetarian restaurants under ₹350 in Bengaluru, no peanuts.
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-stone-200/70 px-2.5 py-0.5 text-[10px] font-semibold text-stone-700">
                    tool: search_restaurants
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                    peanut-free verified
                  </span>
                </div>
                <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-stone-200 bg-white px-3.5 py-2.5 text-stone-700 shadow-sm">
                  Found <strong>Chaat Hub 1</strong> (4.7★, ~22 min). Safe dishes: <strong>Idli Sambar (₹286)</strong> & <strong>Medu Vada (₹286)</strong>. Want to add them?
                </div>
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-orange-600 px-3.5 py-2.5 text-white shadow-sm">
                  Place the order.
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
                  <div className="flex items-center justify-between font-bold">
                    <span>Confirmation Required</span>
                    <span className="font-mono text-[10px] text-amber-700">TTL 5:00</span>
                  </div>
                  <p className="mt-1 text-[11px] text-amber-900">
                    Order preview generated with cryptographic <code className="rounded bg-amber-100 px-1">confirmationId</code>. Waiting for your explicit consent before charging.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="border-t border-stone-200/70 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-tight text-stone-950 sm:text-3xl">
              Engineered for safety, not just demos
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              Prompts are UX — backend code is the security boundary. Every rule is enforced server-side across REST and MCP.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: ShieldCheck,
                title: "Dietary & Allergen Guard",
                desc: "Veg, Jain, Eggetarian & allergen exclusions checked at search, add-to-cart, preview, and final order placement.",
              },
              {
                icon: Lock,
                title: "Atomic Confirmations",
                desc: "Single-use random confirmation IDs bound to user + SHA-256 cart hash. Rejects expired, reused, or tampered orders.",
              },
              {
                icon: Terminal,
                title: "8 Remote MCP Tools",
                desc: "Streamable HTTP endpoint with Bearer JWT auth forwarding directly to the Commerce REST API.",
              },
              {
                icon: Clock,
                title: "Live ETA & Tracking",
                desc: "Haversine distance ETA calculation with documented fallbacks and automated order lifecycle simulator.",
              },
            ].map((item) => (
              <Card key={item.title} className="p-5 hover:border-orange-200 transition-colors">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-stone-900">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{item.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* MCP Integrations */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <Card className="overflow-hidden border-stone-200 bg-stone-950 text-white">
          <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
            <div className="space-y-4">
              <Badge variant="dark" className="bg-orange-600 text-white">
                Remote MCP Server
              </Badge>
              <h2 className="text-2xl font-extrabold sm:text-3xl">
                Connect Claude Desktop, Cursor, or MCP Inspector
              </h2>
              <p className="text-sm text-stone-300 leading-relaxed">
                Every user gets an isolated Bearer JWT via <code className="rounded bg-white/10 px-1.5 py-0.5 text-orange-300">POST /api/eval/token</code>. Pass it to our Streamable HTTP endpoint to unlock all 8 food-ordering tools.
              </p>
              <div className="flex flex-wrap gap-2 text-xs text-stone-300">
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
                  <code key={tool} className="rounded-lg bg-white/10 px-2.5 py-1 text-orange-200">
                    {tool}
                  </code>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/50 p-4 font-mono text-xs text-stone-200 overflow-x-auto">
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
        </Card>
      </section>
    </div>
  );
}
