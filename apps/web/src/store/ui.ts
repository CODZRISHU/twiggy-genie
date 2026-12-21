import { create } from "zustand";
import type { OrderPreviewDTO } from "@twiggy/shared";

interface UiState {
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  toggleCartDrawer: () => void;
  pendingPreview: OrderPreviewDTO | null;
  setPendingPreview: (preview: OrderPreviewDTO | null) => void;
  chatSessionId: string | undefined;
  setChatSessionId: (id: string | undefined) => void;
  toast: { message: string; type: "success" | "error" | "info" } | null;
  showToast: (message: string, type?: "success" | "error" | "info") => void;
  clearToast: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  cartDrawerOpen: false,
  setCartDrawerOpen: (open) => set({ cartDrawerOpen: open }),
  toggleCartDrawer: () => set((s) => ({ cartDrawerOpen: !s.cartDrawerOpen })),
  pendingPreview: null,
  setPendingPreview: (preview) => set({ pendingPreview: preview }),
  chatSessionId: undefined,
  setChatSessionId: (id) => set({ chatSessionId: id }),
  toast: null,
  showToast: (message, type = "info") => {
    set({ toast: { message, type } });
    setTimeout(() => {
      set((s) => (s.toast?.message === message ? { toast: null } : s));
    }, 4000);
  },
  clearToast: () => set({ toast: null }),
}));
