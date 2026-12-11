export type ToastTone = "success" | "info" | "error";

export interface ToastPayload {
  id: string;
  message: string;
  tone: ToastTone;
}

export function showToast(message: string, tone: ToastTone = "info"): void {
  if (typeof window === "undefined") return;
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  window.dispatchEvent(
    new CustomEvent<ToastPayload>("raghav:toast", {
      detail: { id, message, tone },
    })
  );
}
