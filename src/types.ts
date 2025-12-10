export type TransactionType = "credit" | "debit";

export interface GetBalanceInput {
  userId: string;
}

export interface TransactInput {
  idempotentKey: string;
  userId: string;
  amount: string; // incoming as string, we will convert to number
  type: TransactionType;
}

export interface BalanceResponse {
  userId: string;
  balance: number;
}

export interface TransactResponse {
  userId: string;
  balance: number;
  transaction: {
    idempotentKey: string;
    amount: number;
    type: TransactionType;
    createdAt: string;
    status: "processed" | "already_processed";
  };
}
