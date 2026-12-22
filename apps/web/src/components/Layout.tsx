import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ChefHat,
  LogOut,
  Package,
  ShoppingBag,
  Sparkles,
  Store,
  User as UserIcon,
  CheckCircle2,
  AlertCircle,
  Info,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useCart, useProfile } from "../lib/hooks";
import { useUiStore } from "../store/ui";
import { cn } from "../lib/utils";
import { Button, buttonVariants } from "./ui";
import { CartDrawer } from "./CartDrawer";

export function Layout() {
  const { data: user } = useProfile();
  const { data: cart } = useCart(Boolean(user));
  const toggleCart = useUiStore((s) => s.toggleCartDrawer);
  const toast = useUiStore((s) => s.toast);
  const clearToast = useUiStore((s) => s.clearToast);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  // Always reset scroll position on SPA route changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  const handleLogout = async () => {
    await api.logout();
    qc.setQueryData(["profile"], null);
    qc.removeQueries({ queryKey: ["cart"] });
    qc.removeQueries({ queryKey: ["orders"] });
    navigate("/");
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition-colors",
      isActive
        ? "bg-orange-100 text-orange-800"
        : "text-stone-600 hover:bg-stone-100 hover:text-stone-950"
    );

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF7]">
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#FFFBF7]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-sm transition-transform group-hover:scale-105">
              <ChefHat className="h-5 w-5" />
            </div>
            <div className="leading-none">
              <span className="text-base font-extrabold tracking-tight text-stone-950">
                Twiggy <span className="text-orange-600">Genie</span>
              </span>
              <span className="hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                MCP Food Commerce
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            <NavLink to="/chat" className={navClass}>
              <Sparkles className="h-4 w-4" />
              Genie AI
            </NavLink>
            <NavLink to="/restaurants" className={navClass}>
              <Store className="h-4 w-4" />
              Restaurants
            </NavLink>
            {user && (
              <>
                <NavLink to="/orders" className={navClass}>
                  <Package className="h-4 w-4" />
                  Orders
                </NavLink>
                <NavLink to="/profile" className={navClass}>
                  <UserIcon className="h-4 w-4" />
                  Profile
                </NavLink>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {user && (
              <Button
                variant="outline"
                size="sm"
                onClick={toggleCart}
                className="relative"
                aria-label="Open cart"
              >
                <ShoppingBag className="h-4 w-4" />
                <span className="hidden sm:inline">Cart</span>
                {(cart?.itemCount ?? 0) > 0 && (
                  <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-600 px-1 text-[11px] font-bold text-white">
                    {cart?.itemCount}
                  </span>
                )}
              </Button>
            )}

            {user ? (
              <Button variant="ghost" size="sm" onClick={handleLogout} title="Sign out">
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            ) : (
              <Link to="/auth" className={buttonVariants({ size: "sm" })}>
                Sign In
              </Link>
            )}
          </div>
        </div>

        {/* Mobile bottom-strip nav */}
        <nav className="flex md:hidden items-center justify-around border-t border-stone-200/70 bg-white px-2 py-1.5 text-xs">
          <NavLink to="/chat" className={({ isActive }) => cn("flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium whitespace-nowrap", isActive ? "text-orange-700 bg-orange-50" : "text-stone-600")}>
            <Sparkles className="h-3.5 w-3.5" /> Genie
          </NavLink>
          <NavLink to="/restaurants" className={({ isActive }) => cn("flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium whitespace-nowrap", isActive ? "text-orange-700 bg-orange-50" : "text-stone-600")}>
            <Store className="h-3.5 w-3.5" /> Explore
          </NavLink>
          {user && (
            <>
              <NavLink to="/orders" className={({ isActive }) => cn("flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium whitespace-nowrap", isActive ? "text-orange-700 bg-orange-50" : "text-stone-600")}>
                <Package className="h-3.5 w-3.5" /> Orders
              </NavLink>
              <NavLink to="/profile" className={({ isActive }) => cn("flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium whitespace-nowrap", isActive ? "text-orange-700 bg-orange-50" : "text-stone-600")}>
                <UserIcon className="h-3.5 w-3.5" /> Profile
              </NavLink>
            </>
          )}
        </nav>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200/80 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 text-xs text-stone-500">
          <p>
            <strong className="text-stone-700">Twiggy Genie</strong> — Order food from any AI assistant over MCP.
          </p>
          <p>Backend-enforced safety • Atomic order confirmations • Streamable HTTP MCP</p>
        </div>
      </footer>

      <CartDrawer />

      {toast && (
        <div
          role="status"
          onClick={clearToast}
          className={cn(
            "fixed bottom-5 right-5 z-50 flex cursor-pointer items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg animate-fade-up",
            toast.type === "success" && "bg-emerald-700 text-white",
            toast.type === "error" && "bg-red-700 text-white",
            toast.type === "info" && "bg-stone-900 text-white"
          )}
        >
          {toast.type === "success" && <CheckCircle2 className="h-4 w-4" />}
          {toast.type === "error" && <AlertCircle className="h-4 w-4" />}
          {toast.type === "info" && <Info className="h-4 w-4" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
