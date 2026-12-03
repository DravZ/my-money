export type MovementType = "income" | "expense";

export interface Movement {
  id: string;
  concept: string;
  amount: number;
  type: MovementType;
  category: string;
  date: string;
}

export interface FinanceState {
  movements: Movement[];
  budget: number;
}
