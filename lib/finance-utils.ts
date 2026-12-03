import type { Movement } from "@/types/finance";

export function calculateTotals(movements: Movement[]) {
  const income = movements
    .filter((movement) => movement.type === "income")
    .reduce((sum, movement) => sum + movement.amount, 0);
  const expense = movements
    .filter((movement) => movement.type === "expense")
    .reduce((sum, movement) => sum + movement.amount, 0);

  return { income, expense, balance: income - expense };
}

export function calculateBudgetPercentage(expense: number, budget: number) {
  return budget > 0 ? (expense / budget) * 100 : 0;
}

export function getBudgetMessage(percentage: number) {
  if (percentage >= 100) return "Has superado tu presupuesto";
  if (percentage >= 80) return "¡Cuidado! Estás cerca de tu límite";
  if (percentage >= 60) return "Mantén el control de tus gastos";
  return "Vas por buen camino";
}

export function formatCurrency(amount: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
  }).format(amount);
}
