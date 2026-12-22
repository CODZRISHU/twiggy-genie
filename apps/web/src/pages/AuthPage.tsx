import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { ALLERGENS, CITIES, DIETS, LoginSchema, SignupSchema } from "@twiggy/shared";
import { ChefHat, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";
import { useUiStore } from "../store/ui";
import { Button, Card, Input } from "../components/ui";
import { cn } from "../lib/utils";

type LoginValues = z.infer<typeof LoginSchema>;
type SignupValues = z.infer<typeof SignupSchema>;

export function AuthPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);
  const [formError, setFormError] = useState("");
  const qc = useQueryClient();
  const navigate = useNavigate();
  const showToast = useUiStore((s) => s.showToast);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "" },
  });

  const signupForm = useForm<SignupValues>({
    resolver: zodResolver(SignupSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      city: "Bengaluru",
      deliveryAddress: "",
      diet: "veg",
      allergens: [],
      budget: 500,
    },
  });

  const toggleAllergen = (a: string) => {
    setSelectedAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const handleLogin = async (values: LoginValues) => {
    setFormError("");
    try {
      const { user } = await api.login(values);
      qc.setQueryData(["profile"], user);
      qc.invalidateQueries({ queryKey: ["cart"] });
      showToast(`Welcome back, ${user.name}!`, "success");
      navigate("/chat");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Login failed");
    }
  };

  const handleSignup = async (values: SignupValues) => {
    setFormError("");
    try {
      const { user } = await api.signup({
        ...values,
        allergens: selectedAllergens,
      });
      qc.setQueryData(["profile"], user);
      qc.invalidateQueries({ queryKey: ["cart"] });
      showToast(`Account created! Welcome, ${user.name}.`, "success");
      navigate("/chat");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Signup failed");
    }
  };

  return (
    <div className="mx-auto flex max-w-lg flex-col justify-center px-4 pt-12 pb-16 sm:px-6 sm:pt-16">
      <div className="mb-7 text-center">
        <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 via-orange-600 to-amber-600 text-white shadow-[0_12px_28px_-8px_rgba(234,88,12,0.6)]">
          <ChefHat className="h-7 w-7" />
        </div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-stone-950">
          {mode === "login" ? "Welcome back" : "Create your dining profile"}
        </h1>
        <p className="mt-1.5 text-sm text-stone-500">
          Secured with encrypted HttpOnly cookies — zero tokens in browser storage.
        </p>
      </div>

      <Card className="p-6">
        <div className="mb-6 grid grid-cols-2 rounded-xl bg-stone-100 p-1">
          <button
            type="button"
            className={cn(
              "rounded-lg py-2 text-sm font-semibold transition-all cursor-pointer",
              mode === "login" ? "bg-white text-stone-950 shadow-sm" : "text-stone-600"
            )}
            onClick={() => {
              setMode("login");
              setFormError("");
            }}
          >
            Login
          </button>
          <button
            type="button"
            className={cn(
              "rounded-lg py-2 text-sm font-semibold transition-all cursor-pointer",
              mode === "signup" ? "bg-white text-stone-950 shadow-sm" : "text-stone-600"
            )}
            onClick={() => {
              setMode("signup");
              setFormError("");
            }}
          >
            Sign Up
          </button>
        </div>

        {formError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {formError}
          </div>
        )}

        {mode === "login" ? (
          <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">Email</label>
              <Input type="email" placeholder="you@example.com" {...loginForm.register("email")} />
              {loginForm.formState.errors.email && (
                <p className="mt-1 text-xs text-red-600">{loginForm.formState.errors.email.message}</p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">Password</label>
              <Input type="password" placeholder="••••••••" {...loginForm.register("password")} />
              {loginForm.formState.errors.password && (
                <p className="mt-1 text-xs text-red-600">{loginForm.formState.errors.password.message}</p>
              )}
            </div>
            <Button
              type="submit"
              className="w-full"
              size="lg"
              loading={loginForm.formState.isSubmitting}
            >
              Sign In
            </Button>
          </form>
        ) : (
          <form onSubmit={signupForm.handleSubmit(handleSignup)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">Full Name</label>
                <Input placeholder="Aarav Sharma" {...signupForm.register("name")} />
                {signupForm.formState.errors.name && (
                  <p className="mt-1 text-xs text-red-600">{signupForm.formState.errors.name.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">City</label>
                <select
                  className="flex h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm focus:border-orange-500 focus:outline-none"
                  {...signupForm.register("city")}
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">Email</label>
              <Input type="email" placeholder="you@example.com" {...signupForm.register("email")} />
              {signupForm.formState.errors.email && (
                <p className="mt-1 text-xs text-red-600">{signupForm.formState.errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">Password</label>
              <Input type="password" placeholder="At least 8 characters" {...signupForm.register("password")} />
              {signupForm.formState.errors.password && (
                <p className="mt-1 text-xs text-red-600">{signupForm.formState.errors.password.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">Delivery Address</label>
              <Input placeholder="123 MG Road, Apt 4B" {...signupForm.register("deliveryAddress")} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">Dietary Preference</label>
                <select
                  className="flex h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm capitalize focus:border-orange-500 focus:outline-none"
                  {...signupForm.register("diet")}
                >
                  {DIETS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">Default Budget (₹)</label>
                <Input
                  type="number"
                  min={50}
                  max={50000}
                  {...signupForm.register("budget", { valueAsNumber: true })}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                Allergens to strictly block
              </label>
              <div className="flex flex-wrap gap-2">
                {ALLERGENS.map((a) => {
                  const active = selectedAllergens.includes(a);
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
              type="submit"
              className="w-full"
              size="lg"
              loading={signupForm.formState.isSubmitting}
            >
              Create Safe Account
            </Button>
          </form>
        )}

        <div className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          Dietary & allergen rules are enforced strictly in backend APIs and MCP tools.
        </div>
      </Card>
    </div>
  );
}
