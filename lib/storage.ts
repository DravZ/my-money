import type { FinanceState } from "@/types/finance";

export const STORAGE_KEYS = {
  finance: "mi-bolsillo-finance",
  budgetAlert: "mi-bolsillo-budget-alert",
} as const;

export function loadFinance(): FinanceState {
  if (typeof window === "undefined") {
    return { movements: [], budget: 2000 };
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.finance);
    if (!stored) return { movements: [], budget: 2000 };

    const parsed = JSON.parse(stored) as Partial<FinanceState>;
    return {
      movements: Array.isArray(parsed.movements) ? parsed.movements : [],
      budget:
        typeof parsed.budget === "number" && parsed.budget > 0
          ? parsed.budget
          : 2000,
    };
  } catch {
    return { movements: [], budget: 2000 };
  }
}

export function saveFinance(state: FinanceState): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEYS.finance, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
