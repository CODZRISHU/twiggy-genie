import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, ShieldCheck, Terminal, User as UserIcon } from "lucide-react";
import { ALLERGENS, CITIES, DIETS, type Diet } from "@twiggy/shared";
import { api, MCP_PUBLIC_URL } from "../lib/api";
import { useProfile } from "../lib/hooks";
import { useUiStore } from "../store/ui";
import { Button, buttonVariants, Card, EmptyState, Input } from "../components/ui";
import { cn } from "../lib/utils";

export function ProfilePage() {
  const { data: user, isLoading } = useProfile();
  const qc = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  const [name, setName] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [diet, setDiet] = useState<Diet>("veg");
  const [budget, setBudget] = useState(500);
  const [allergens, setAllergens] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setCity(user.city);
      setDeliveryAddress(user.deliveryAddress ?? "");
      setDiet(user.diet);
      setBudget(user.budget);
      setAllergens(user.allergens);
    }
  }, [user]);

  const updateMutation = useMutation({
    mutationFn: () =>
      api.updateProfile({
        name,
        city,
        deliveryAddress: deliveryAddress || null,
        diet,
        budget: Number(budget),
        allergens,
      }),
    onSuccess: (data) => {
      qc.setQueryData(["profile"], data.user);
      qc.invalidateQueries({ queryKey: ["cart"] });
      qc.invalidateQueries({ queryKey: ["restaurants"] });
      showToast("Profile & safety guardrails updated!", "success");
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : "Update failed", "error");
    },
  });

  if (isLoading) {
    return <div className="p-12 text-center text-sm text-stone-500">Loading profile…</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<UserIcon className="h-6 w-6" />}
          title="Sign in to manage preferences"
          description="Set your dietary rules, allergens, delivery address, and default budget."
          action={<Link to="/auth" className={buttonVariants()}>Sign In</Link>}
        />
      </div>
    );
  }

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        "twiggy-genie": {
          url: MCP_PUBLIC_URL,
          headers: { Authorization: "Bearer <PASTE_JWT_FROM_POST_/api/eval/token>" },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-stone-950 sm:text-3xl">Your Food Profile</h1>
        <p className="text-sm text-stone-500">{user.email}</p>
      </div>

      <Card className="p-6 space-y-5">
        <div className="flex items-center gap-2 text-sm font-bold text-stone-950">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          Safety & Delivery Preferences
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">Name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">City</label>
            <select
              className="h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-stone-700">
            Delivery Address
          </label>
          <Input value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Dietary Requirement
            </label>
            <select
              className="h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm capitalize"
              value={diet}
              onChange={(e) => setDiet(e.target.value as Diet)}
            >
              {DIETS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Default Budget (₹)
            </label>
            <Input
              type="number"
              min={50}
              max={50000}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold text-stone-700">
            Blocked Allergens (strictly enforced across REST API, AI Agent & MCP)
          </label>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((a) => {
              const active = allergens.includes(a);
              return (
                <button
                  type="button"
                  key={a}
                  onClick={() => toggleAllergen(a)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold capitalize transition-colors cursor-pointer",
                    active
                      ? "border-red-500 bg-red-50 text-red-700"
                      : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                  )}
                >
                  {a.replace("_", " ")}
                </button>
              );
            })}
          </div>
        </div>

        <Button
          size="lg"
          loading={updateMutation.isPending}
          onClick={() => updateMutation.mutate()}
        >
          Save Preferences
        </Button>
      </Card>

      {/* MCP Config Guide */}
      <Card className="p-6 space-y-3 bg-stone-950 text-white border-stone-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Terminal className="h-4 w-4 text-orange-400" />
            Connect External AI Assistants over MCP
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              navigator.clipboard.writeText(mcpSnippet);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <p className="text-xs text-stone-400">
          For security, session cookies are never exposed in JavaScript. Request a scoped Bearer JWT from{" "}
          <code className="text-orange-300">POST /api/eval/token</code> when connecting Claude Desktop, Cursor, or MCP Inspector.
        </p>
        <pre className="overflow-x-auto rounded-xl bg-black/50 p-4 font-mono text-xs text-stone-200">
          {mcpSnippet}
        </pre>
      </Card>
    </div>
  );
}
