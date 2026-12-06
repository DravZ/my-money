"use client";

import { useEffect, useState } from "react";
import { formatCurrency } from "@/lib/finance-utils";
import { STORAGE_KEYS } from "@/lib/storage";

const notificationIcon = "/images/icos/icon-192x192.png";
const notificationBadge = "/images/icos/icon-96x96.png";

type BudgetAlert = {
  level: "warning" | "exhausted" | "exceeded";
  title: string;
  body: string;
};

function getBudgetAlert(expense: number, budget: number, percentage: number): BudgetAlert | null {
  if (percentage < 80) return null;
  if (expense > budget) {
    return {
      level: "exceeded",
      title: "Presupuesto excedido",
      body: `Has gastado ${formatCurrency(expense)}; superaste tu presupuesto de ${formatCurrency(budget)} por ${formatCurrency(expense - budget)}.`,
    };
  }
  if (expense === budget) {
    return {
      level: "exhausted",
      title: "Presupuesto agotado",
      body: `Has utilizado todo tu presupuesto de ${formatCurrency(budget)}.`,
    };
  }
  return {
    level: "warning",
    title: `Presupuesto al ${Math.floor(percentage)}%`,
    body: `Has gastado ${formatCurrency(expense)} de ${formatCurrency(budget)}. Te quedan ${formatCurrency(budget - expense)}.`,
  };
}

export function useNotifications(
  percentage: number,
  expense: number,
  budget: number,
) {
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const alert = getBudgetAlert(expense, budget, percentage);
    if (!alert) {
      window.localStorage.removeItem(STORAGE_KEYS.budgetAlert);
      return;
    }
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if (window.localStorage.getItem(STORAGE_KEYS.budgetAlert) === alert.level) return;

    const alertBudget = async () => {
      try {
        if (!("serviceWorker" in navigator)) return;
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification(alert.title, {
          body: alert.body,
          icon: notificationIcon,
          badge: notificationBadge,
        });
        window.localStorage.setItem(STORAGE_KEYS.budgetAlert, alert.level);
        setError(null);
      } catch {
        setError("No se pudo mostrar la alerta de presupuesto.");
      }
    };
    void alertBudget();
  }, [percentage, expense, budget, alertsEnabled]);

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
      const currentAlert = getBudgetAlert(expense, budget, percentage);
      if (currentAlert) {
        await registration.showNotification(currentAlert.title, {
          body: currentAlert.body,
          icon: notificationIcon,
          badge: notificationBadge,
        });
        window.localStorage.setItem(STORAGE_KEYS.budgetAlert, currentAlert.level);
      } else {
        await registration.showNotification("Notificaciones activadas", {
          body: "Te avisaremos cuando tus gastos alcancen el 80% de tu presupuesto mientras la aplicación esté abierta.",
          icon: notificationIcon,
          badge: notificationBadge,
        });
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
