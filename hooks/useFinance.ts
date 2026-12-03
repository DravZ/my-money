"use client";

import { useEffect, useState } from "react";
import { loadFinance, saveFinance } from "@/lib/storage";
import type { Movement } from "@/types/finance";

export function useFinance() {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [budget, setBudget] = useState(2000);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const state = loadFinance();
      setMovements(state.movements);
      setBudget(state.budget);
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const persist = (nextMovements: Movement[], nextBudget: number) => {
    return saveFinance({ movements: nextMovements, budget: nextBudget });
  };

  const addMovement = (movement: Omit<Movement, "id" | "date">) => {
    const next: Movement = {
      ...movement,
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
      date: new Date().toISOString(),
    };
    const nextMovements = [next, ...movements];
    if (!persist(nextMovements, budget)) return false;
    setMovements(nextMovements);
    return true;
  };

  const deleteMovement = (id: string) => {
    const nextMovements = movements.filter((movement) => movement.id !== id);
    if (!persist(nextMovements, budget)) return false;
    setMovements(nextMovements);
    return true;
  };

  const updateBudget = (nextBudget: number) => {
    if (!persist(movements, nextBudget)) return false;
    setBudget(nextBudget);
    return true;
  };

  return { movements, budget, hydrated, addMovement, deleteMovement, updateBudget };
}
