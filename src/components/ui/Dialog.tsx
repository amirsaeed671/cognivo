"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

/**
 * In-app replacement for React Native's Alert.alert: a modal with a title,
 * optional message and a list of actions. `useDialog().show(...)` from
 * anywhere below <DialogProvider>.
 */
export type DialogAction = {
  text: string;
  style?: "default" | "cancel" | "destructive";
  onPress?: () => void;
};

type DialogOptions = { title: string; message?: string; actions?: DialogAction[] };

type DialogApi = { show: (options: DialogOptions) => void };

const DialogContext = createContext<DialogApi | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<DialogOptions | null>(null);
  const show = useCallback((options: DialogOptions) => setDialog(options), []);
  const close = () => setDialog(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDialog(null);
    window.addEventListener("keydown", onKey);
    panelRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog]);

  const actions = dialog?.actions?.length ? dialog.actions : [{ text: "OK" }];
  const stacked = actions.length > 2;

  return (
    <DialogContext.Provider value={{ show }}>
      {children}
      <AnimatePresence>
        {dialog && (
          <motion.div
            key="dialog"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          >
            <motion.div
              ref={panelRef}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="dialog-title"
              className="w-full max-w-sm rounded-3xl border border-surface-border bg-surface-card p-5 shadow-xl"
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 id="dialog-title" className="text-lg font-bold text-ink">
                {dialog.title}
              </h2>
              {dialog.message ? <p className="mt-1 text-sm leading-5 text-ink/70">{dialog.message}</p> : null}
              <div className={`mt-5 flex gap-2 ${stacked ? "flex-col" : "flex-row-reverse"}`}>
                {actions.map((a) => (
                  <button
                    key={a.text}
                    type="button"
                    onClick={() => {
                      close();
                      a.onPress?.();
                    }}
                    className={`rounded-2xl border-2 border-b-4 px-4 py-3 text-sm font-semibold ${stacked ? "w-full" : "flex-1"} ${
                      a.style === "destructive"
                        ? "border-incorrect-dark bg-incorrect text-white"
                        : a.style === "cancel"
                          ? "border-surface-border bg-surface text-ink/70"
                          : "border-brand-dark bg-brand text-white"
                    }`}
                  >
                    {a.text}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogApi {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error("useDialog must be used inside <DialogProvider>");
  return ctx;
}
