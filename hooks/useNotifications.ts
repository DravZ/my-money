"use client";

import { useEffect, useState } from "react";
import { STORAGE_KEYS } from "@/lib/storage";

const budgetAlertTitle = "¡Cuidado con tu presupuesto!";
const budgetAlertBody =
  "Has utilizado el 80% o más de tu presupuesto. Revisa tus gastos para mantener tus finanzas bajo control.";
const notificationIcon = "/images/icos/icon-192x192.png";
const notificationBadge = "/images/icos/icon-96x96.png";

export function useNotifications(
  percentage: number,
  budgetResetKey: number,
) {
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        await registration.showNotification(budgetAlertTitle, {
          body: budgetAlertBody,
          icon: notificationIcon,
          badge: notificationBadge,
        });
        window.localStorage.setItem(STORAGE_KEYS.budgetAlert, "sent");
        setError(null);
      } catch {
        setError("No se pudo mostrar la alerta de presupuesto.");
      }
    };
    void alertBudget();
  }, [percentage, budgetResetKey, alertsEnabled]);

  const enableNotifications = async () => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      return "unsupported" as const;
    }
    if (Notification.permission === "denied") return "denied" as const;

    try {
      const permission =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      if (permission !== "granted") return "denied" as const;

      await navigator.serviceWorker.register("/service-worker.js");
      const registration = await navigator.serviceWorker.ready;
      const budgetAlertPending =
        percentage >= 80 &&
        window.localStorage.getItem(STORAGE_KEYS.budgetAlert) !== "sent";

      await registration.showNotification(
        budgetAlertPending ? budgetAlertTitle : "Notificaciones activadas",
        {
          body: budgetAlertPending
            ? budgetAlertBody
            : "Te avisaremos cuando tus gastos alcancen el 80% del presupuesto mientras la aplicación esté abierta.",
          icon: notificationIcon,
          badge: notificationBadge,
        },
      );
      if (budgetAlertPending) {
        window.localStorage.setItem(STORAGE_KEYS.budgetAlert, "sent");
      }
      setAlertsEnabled(true);
      setError(null);
    } catch {
      return "error" as const;
    }
    return "granted" as const;
  };

  return { enableNotifications, error };
}
