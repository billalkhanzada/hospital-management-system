import { create } from "zustand";

export type ToastTone = "success" | "error" | "warning" | "info";
export type Toast = { id: number; tone: ToastTone; message: string };

type ToastState = { toasts: Toast[]; dismiss: (id: number) => void };

export const useToastStore = create<ToastState>()((set) => ({
  toasts: [], dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

let nextId = 1;

// Shows a short message. Errors stay longer so they can be read.
const show = (tone: ToastTone) => (message: string): void => {
  const id = nextId++;
  useToastStore.setState((state) => ({ toasts: [...state.toasts.slice(-3), { id, tone, message }] }));
  setTimeout(() => useToastStore.getState().dismiss(id), tone === "error" ? 9000 : 5000);
};

export const toast = { success: show("success"), error: show("error"), warning: show("warning"), info: show("info") };
