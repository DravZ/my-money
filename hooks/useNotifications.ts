"use client";

import { useEffect, useRef, useState } from "react";
import { formatCurrency } from "@/lib/finance-utils";

const notificationIcon = "/images/icos/icon-192x192.png";
const notificationBadge = "/images/icos/icon-96x96.png";

type BudgetAlert = {
  title: string;
  body: string;
};

function getBudgetAlert(expense: number, budget: number, percentage: number): BudgetAlert | null {
  if (percentage < 80) return null;
  if (expense > budget) {
    return {
      title: `Presupuesto excedido (${Math.floor(percentage)}%)`,
      body: `Has gastado ${formatCurrency(expense)}; superaste tu presupuesto de ${formatCurrency(budget)} por ${formatCurrency(expense - budget)}.`,
    };
  }
  if (expense === budget) {
    return {
      title: "Presupuesto agotado (100%)",
      body: `Has utilizado todo tu presupuesto de ${formatCurrency(budget)}.`,
    };
  }
  return {
    title: `Presupuesto al ${Math.floor(percentage)}%`,
    body: `Has gastado ${formatCurrency(expense)} de ${formatCurrency(budget)}. Te quedan ${formatCurrency(budget - expense)}.`,
  };
}

export function useNotifications(
  percentage: number,
  expense: number,
  budget: number,
  hydrated: boolean,
) {
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previousExpense = useRef<number | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    const expenseWas = previousExpense.current;
    previousExpense.current = expense;
    if (expenseWas === null || expense <= expenseWas) return;

    const alert = getBudgetAlert(expense, budget, percentage);
    if (!alert) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    const alertBudget = async () => {
      try {
        if (!("serviceWorker" in navigator)) return;
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification(alert.title, {
          body: alert.body,
          icon: notificationIcon,
          badge: notificationBadge,
        });
        setError(null);
      } catch {
        setError("No se pudo mostrar la alerta de presupuesto.");
      }
    };
    void alertBudget();
  }, [percentage, expense, budget, hydrated, alertsEnabled]);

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
