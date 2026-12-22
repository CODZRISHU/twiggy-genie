import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Truck,
  Utensils,
  XCircle,
} from "lucide-react";
import { ACTIVE_ORDER_LIFECYCLE } from "@twiggy/shared";
import { api } from "../lib/api";
import { useProfile } from "../lib/hooks";
import { useUiStore } from "../store/ui";
import { formatCurrency, formatStatusLabel } from "../lib/utils";
import { Badge, Button, buttonVariants, Card, EmptyState, Spinner } from "../components/ui";

const STEP_ICONS = [Package, CheckCircle2, Utensils, Truck, CheckCircle2];

export function OrdersPage() {
  const { id } = useParams<{ id?: string }>();
  const { data: user } = useProfile();
  const qc = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const ordersQuery = useQuery({
    queryKey: ["orders"],
    queryFn: async () => (await api.listOrders()).orders,
    enabled: Boolean(user) && !id,
    refetchInterval: 8000,
  });

  const detailQuery = useQuery({
    queryKey: ["order", id],
    queryFn: async () => (await api.getOrder(id!)).order,
    enabled: Boolean(user) && Boolean(id),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "DELIVERED" || status === "CANCELLED" ? false : 4000;
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (orderId: string) => api.cancelOrder(orderId, "Cancelled from tracking page"),
    onSuccess: (data) => {
      qc.setQueryData(["order", id], data.order);
      qc.invalidateQueries({ queryKey: ["orders"] });
      showToast("Order cancelled", "info");
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : "Could not cancel order", "error");
    },
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="Sign in to view your orders"
          description="Track live delivery progress and inspect your order history."
          action={<Link to="/auth" className={buttonVariants()}>Sign In</Link>}
        />
      </div>
    );
  }

  // Single Order Live Tracking View
  if (id) {
    if (detailQuery.isLoading) {
      return (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      );
    }
    const order = detailQuery.data;
    if (!order) {
      return (
        <div className="mx-auto max-w-xl px-4 py-16">
          <EmptyState
            icon={<Package className="h-6 w-6" />}
            title="Order not found"
            description="This order doesn't exist or belongs to another user."
            action={<Link to="/orders" className={buttonVariants({ variant: "outline" })}>All Orders</Link>}
          />
        </div>
      );
    }

    const cancelled = order.status === "CANCELLED";
    const currentIndex = ACTIVE_ORDER_LIFECYCLE.indexOf(order.status);

    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to="/orders" className="text-xs font-semibold text-orange-600 hover:underline">
              ← Back to orders
            </Link>
            <h1 className="mt-1 text-2xl font-extrabold text-stone-950">
              Order {order.orderNumber}
            </h1>
            <p className="text-xs text-stone-500">
              {order.restaurantName} • {order.city}
            </p>
          </div>
          <Badge variant={cancelled ? "danger" : order.status === "DELIVERED" ? "veg" : "brand"} className="px-3 py-1 text-xs">
            {formatStatusLabel(order.status)}
          </Badge>
        </div>

        {/* Live Lifecycle Timeline */}
        <Card className="p-6">
          {cancelled ? (
            <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
              <XCircle className="h-6 w-6 shrink-0 text-red-600" />
              <div>
                <p className="font-bold text-sm">Order Cancelled</p>
                <p className="text-xs">{order.cancellationReason ?? "Cancelled by user."}</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2">
              {ACTIVE_ORDER_LIFECYCLE.map((step, idx) => {
                const Icon = STEP_ICONS[idx];
                const done = idx <= currentIndex;
                return (
                  <div key={step} className="flex flex-col items-center text-center gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-2xl transition-all ${
                        done
                          ? "bg-orange-600 text-white shadow-sm"
                          : "bg-stone-100 text-stone-400"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className={`text-[10px] sm:text-xs font-semibold ${done ? "text-stone-900" : "text-stone-400"}`}>
                      {formatStatusLabel(step)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-4 text-xs text-stone-600">
            {!cancelled ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-orange-600" />
                Estimated delivery: <strong>~{order.etaMinutes} mins</strong> ({order.etaSource.replace(/_/g, " ")})
              </span>
            ) : (
              <span className="text-stone-400">Delivery cancelled</span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-stone-400" />
              {order.deliveryAddress}
            </span>
          </div>
        </Card>

        {/* Items & Totals */}
        <Card className="p-6 space-y-4">
          <h2 className="text-sm font-bold text-stone-950">Order Items</h2>
          <div className="space-y-2 text-sm">
            {order.items.map((item) => (
              <div key={item.dishId} className="flex justify-between">
                <span>{item.quantity}x {item.name}</span>
                <span className="font-semibold">{formatCurrency(item.lineTotal)}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1 border-t border-stone-100 pt-3 text-xs text-stone-600">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(order.pricing.subtotal)}</span></div>
            <div className="flex justify-between"><span>Delivery Fee</span><span>{formatCurrency(order.pricing.deliveryFee)}</span></div>
            <div className="flex justify-between"><span>GST (5%)</span><span>{formatCurrency(order.pricing.tax)}</span></div>
            <div className="flex justify-between pt-2 font-extrabold text-sm text-stone-950"><span>Total</span><span>{formatCurrency(order.pricing.total)}</span></div>
          </div>

          {order.canCancel && (
            <div className="pt-2">
              {!confirmingCancel ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-red-700 border-red-200 hover:bg-red-50"
                  onClick={() => setConfirmingCancel(true)}
                >
                  Cancel Order
                </Button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                  <span className="font-semibold">Cancel order {order.orderNumber}?</span>
                  <Button
                    variant="destructive"
                    size="sm"
                    loading={cancelMutation.isPending}
                    onClick={() => {
                      cancelMutation.mutate(order.orderNumber);
                      setConfirmingCancel(false);
                    }}
                  >
                    Yes, Cancel
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmingCancel(false)}
                  >
                    Keep Order
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Event Log */}
        <Card className="p-6 space-y-3">
          <h2 className="text-sm font-bold text-stone-950">Status Updates</h2>
          <div className="space-y-2.5">
            {order.events.map((ev, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3 text-xs border-l-2 border-orange-300 pl-3">
                <div>
                  <span className="font-bold text-stone-900">{formatStatusLabel(ev.status)}: </span>
                  <span className="text-stone-600">{ev.message}</span>
                </div>
                <span className="text-[11px] text-stone-400 whitespace-nowrap">
                  {new Date(ev.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  // Order History List
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-extrabold text-stone-950 sm:text-3xl">Your Orders</h1>

      {ordersQuery.isLoading ? (
        <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>
      ) : !ordersQuery.data || ordersQuery.data.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No orders yet"
          description="Chat with Twiggy Genie or explore menus to place your first safe order."
          action={<Link to="/chat" className={buttonVariants()}>Order with Genie AI</Link>}
        />
      ) : (
        <div className="space-y-3">
          {ordersQuery.data.map((order) => (
            <Link key={order.id} to={`/orders/${order.orderNumber}`}>
              <Card className="p-5 hover:border-orange-300 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-stone-900">{order.orderNumber}</span>
                    <Badge
                      variant={
                        order.status === "CANCELLED"
                          ? "danger"
                          : order.status === "DELIVERED"
                            ? "veg"
                            : "brand"
                      }
                    >
                      {formatStatusLabel(order.status)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm font-bold text-stone-900">{order.restaurantName}</p>
                  <p className="text-xs text-stone-500">
                    {order.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-base font-extrabold text-stone-950">{formatCurrency(order.pricing.total)}</p>
                  <p className="text-[11px] text-stone-400">
                    {new Date(order.createdAt).toLocaleString()}
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
