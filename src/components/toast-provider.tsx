"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";

type ToastKind = "success" | "error" | "info";
type ToastItem = { id: number; message: string; kind: ToastKind };
type ToastContextValue = { toast: (message: string, kind?: ToastKind) => void };
const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const toast = useCallback((message: string, kind: ToastKind = "info") => {
    const id = ++nextId.current;
    setItems((current) => [...current.slice(-2), { id, message, kind }]);
    timers.current.set(id, setTimeout(() => dismiss(id), 4200));
  }, [dismiss]);

  useEffect(() => () => {
    timers.current.forEach((timer) => clearTimeout(timer));
    timers.current.clear();
  }, []);

  return <ToastContext.Provider value={{ toast }}>
    {children}
    <div className="toast-region" aria-label="Notifications" aria-live="polite" aria-relevant="additions">
      {items.map((item) => <div className={`toast-item toast-${item.kind}`} role={item.kind === "error" ? "alert" : "status"} key={item.id}>
        {item.kind === "success" ? <CheckCircle2 size={18}/> : item.kind === "error" ? <XCircle size={18}/> : <Info size={18}/>}
        <span>{item.message}</span>
        <button type="button" className="toast-dismiss" aria-label="Dismiss notification" onClick={() => dismiss(item.id)}><X size={16}/></button>
      </div>)}
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context.toast;
}
