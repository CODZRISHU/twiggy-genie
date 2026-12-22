import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  MapPin,
  Package,
  ShieldCheck,
  User as UserIcon,
  Wallet,
} from "lucide-react";
import { ALLERGENS, CITIES, DIETS, type Diet } from "@twiggy/shared";
import { api } from "../lib/api";
import { useProfile } from "../lib/hooks";
import { useUiStore } from "../store/ui";
import { cn, formatCurrency, formatStatusLabel } from "../lib/utils";
import { Badge, Button, buttonVariants, Card, EmptyState, Input } from "../components/ui";

const DIET_META: Record<Diet, { label: string; desc: string }> = {
  veg: { label: "Vegetarian", desc: "Pure veg dishes only" },
  jain: { label: "Jain", desc: "Jain-friendly veg only" },
  eggetarian: { label: "Eggetarian", desc: "Veg + egg dishes" },
  nonveg: { label: "Non-Veg", desc: "All menu categories" },
};

export function ProfilePage() {
  const { data: user, isLoading } = useProfile();
  const qc = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  const ordersQuery = useQuery({
    queryKey: ["orders"],
    queryFn: async () => (await api.listOrders()).orders,
    enabled: Boolean(user),
  });

  const [name, setName] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [diet, setDiet] = useState<Diet>("veg");
  const [budget, setBudget] = useState(500);
  const [allergens, setAllergens] = useState<string[]>([]);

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
      showToast("Preferences saved successfully!", "success");
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : "Update failed", "error");
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-stone-500">
        Loading your profile…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<UserIcon className="h-6 w-6" />}
          title="Sign in to manage preferences"
          description="Set your dietary rules, allergens, delivery address, and default budget."
          action={
            <Link to="/auth" className={buttonVariants()}>
              Sign In
            </Link>
          }
        />
      </div>
    );
  }

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0]?.toUpperCase())
    .slice(0, 2)
    .join("") || "U";

  const recentOrders = (ordersQuery.data ?? []).slice(0, 3);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 animate-fade-up">
      <div className="mb-7">
        <h1 className="font-display text-3xl font-extrabold text-stone-950 sm:text-4xl">
          Your Food Profile
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Personalize your taste, delivery details, and dining safety preferences.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Account Summary + Recent Orders */}
        <div className="space-y-5 lg:col-span-4">
          <Card className="overflow-hidden border-stone-200/80">
            <div className="h-20 bg-gradient-to-br from-orange-500 via-amber-500 to-rose-500" />
            <div className="px-5 pb-5">
              <div className="-mt-9 flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-white bg-stone-900 font-display text-xl font-extrabold text-white shadow-md">
                {initials}
              </div>
              <h2 className="mt-3 font-display text-xl font-extrabold text-stone-950">
                {user.name}
              </h2>
              <p className="text-xs text-stone-500 truncate">{user.email}</p>

              <div className="mt-4 space-y-2.5 border-t border-stone-100 pt-4 text-xs text-stone-600">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-stone-500">
                    <MapPin className="h-3.5 w-3.5 text-orange-500" /> City
                  </span>
                  <span className="font-bold text-stone-900">{user.city}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-stone-500">
                    <Wallet className="h-3.5 w-3.5 text-orange-500" /> Budget
                  </span>
                  <span className="font-bold text-stone-900 tabular-nums">
                    {formatCurrency(user.budget)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-stone-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Diet
                  </span>
                  <Badge variant="veg" className="capitalize">
                    {user.diet}
                  </Badge>
                </div>
              </div>

              {user.allergens.length > 0 && (
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {user.allergens.map((a) => (
                    <Badge key={a} variant="danger" className="capitalize">
                      No {a.replace("_", " ")}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-950">
                <Package className="h-4 w-4 text-orange-600" />
                Recent Orders
              </h3>
              <Link
                to="/orders"
                className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700"
              >
                View all
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <p className="text-xs text-stone-400 py-3">
                No orders yet — ask Genie AI for your first safe recommendation!
              </p>
            ) : (
              <div className="space-y-2">
                {recentOrders.map((order) => (
                  <Link
                    key={order.id}
                    to={`/orders/${order.orderNumber}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-stone-100 bg-stone-50/70 p-2.5 text-xs hover:border-orange-200 hover:bg-orange-50/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-stone-900">{order.restaurantName}</p>
                      <p className="text-[11px] text-stone-500">
                        {formatStatusLabel(order.status)}
                      </p>
                    </div>
                    <span className="font-bold text-stone-900 tabular-nums shrink-0">
                      {formatCurrency(order.pricing.total)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Clean Consumer Preferences Form */}
        <Card className="p-6 sm:p-7 space-y-6 lg:col-span-8">
          <div className="flex items-center gap-2.5 border-b border-stone-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-stone-950">
                Dining & Safety Preferences
              </h2>
              <p className="text-xs text-stone-500">
                Automatically applied across search, menus, cart, and Genie AI.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-xs font-semibold text-stone-700"
              >
                Full Name
              </label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="profile-city"
                className="mb-1.5 block text-xs font-semibold text-stone-700"
              >
                City
              </label>
              <select
                id="profile-city"
                className="h-10 w-full rounded-xl border border-stone-200/90 bg-white px-3.5 text-sm shadow-[inset_0_1px_2px_rgba(24,20,17,0.03)] focus:border-orange-500 focus:outline-none focus:ring-4 focus:ring-orange-500/10"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="profile-address"
                className="mb-1.5 block text-xs font-semibold text-stone-700"
              >
                Delivery Address
              </label>
              <Input
                id="profile-address"
                placeholder="Flat, street, landmark"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="profile-budget"
                className="mb-1.5 block text-xs font-semibold text-stone-700"
              >
                Default Budget (₹)
              </label>
              <Input
                id="profile-budget"
                type="number"
                min={50}
                max={50000}
                className="tabular-nums"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
              />
            </div>
          </div>

          {/* Interactive Diet Selection Cards */}
          <div>
            <span className="mb-2.5 block text-xs font-semibold text-stone-700">
              Dietary Preference
            </span>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {DIETS.map((d) => {
                const active = diet === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDiet(d)}
                    className={cn(
                      "flex items-center justify-between rounded-2xl border p-3.5 text-left transition-all cursor-pointer",
                      active
                        ? "border-orange-500 bg-orange-50/70 shadow-[0_4px_14px_-6px_rgba(234,88,12,0.35)]"
                        : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/60"
                    )}
                  >
                    <div>
                      <p className={cn("text-sm font-bold", active ? "text-orange-950" : "text-stone-900")}>
                        {DIET_META[d].label}
                      </p>
                      <p className="text-[11px] text-stone-500">{DIET_META[d].desc}</p>
                    </div>
                    <div
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-full border transition-colors",
                        active
                          ? "border-orange-600 bg-orange-600 text-white"
                          : "border-stone-300 bg-white"
                      )}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Allergen Chips */}
          <div>
            <span className="mb-2 block text-xs font-semibold text-stone-700">
              Allergens to Block Automatically
            </span>
            <p className="mb-3 text-[11px] text-stone-400">
              Select any ingredients you want permanently blocked from recommendations and cart orders.
            </p>
            <div className="flex flex-wrap gap-2">
              {ALLERGENS.map((a) => {
                const active = allergens.includes(a);
                return (
                  <button
                    type="button"
                    key={a}
                    onClick={() => toggleAllergen(a)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition-all cursor-pointer",
                      active
                        ? "border-rose-500 bg-rose-50 text-rose-700 shadow-sm"
                        : "border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50"
                    )}
                  >
                    {active && <Check className="h-3 w-3" />}
                    {a.replace("_", " ")}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end border-t border-stone-100 pt-5">
            <Button
              size="lg"
              className="rounded-2xl px-7"
              loading={updateMutation.isPending}
              onClick={() => updateMutation.mutate()}
            >
              Save Preferences
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
