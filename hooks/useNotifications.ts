"use client";

import { useEffect } from "react";
import { STORAGE_KEYS } from "@/lib/storage";

export function useNotifications(
  percentage: number,
  budgetResetKey: number,
) {
  useEffect(() => {
    if (percentage < 80) {
      window.localStorage.removeItem(STORAGE_KEYS.budgetAlert);
      return;
    }
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if (window.localStorage.getItem(STORAGE_KEYS.budgetAlert) === "sent") return;

    const alertBudget = async () => {
      try {
        if (!("serviceWorker" in navigator)) return;
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification("¡Cuidado con tu presupuesto!", {
          body: "Has utilizado el 80% o más de tu presupuesto. Revisa tus gastos para mantener tus finanzas bajo control.",
          icon: "/images/icos/icon-192x192.png",
          badge: "/images/icos/icon-96x96.png",
        });
        window.localStorage.setItem(STORAGE_KEYS.budgetAlert, "sent");
      } catch {
        // The native notification can remain unavailable in restricted browsers.
      }
    };
    void alertBudget();
  }, [percentage, budgetResetKey]);

  const enableNotifications = async () => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      return "unsupported" as const;
    }
    if (Notification.permission === "denied") return "denied" as const;
    const permission =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
    if (permission !== "granted") return "denied" as const;

    try {
      await navigator.serviceWorker.register("/service-worker.js");
    } catch {
      return "unsupported" as const;
    }
    return "granted" as const;
  };

  return { enableNotifications };
}
