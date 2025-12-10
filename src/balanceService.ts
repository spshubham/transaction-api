import {
  GetCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient } from "./dynamoClient";
import {
  GetBalanceInput,
  BalanceResponse,
  TransactInput,
  TransactResponse,
} from "./types";

const TABLE_NAME = "UserBalances";

/**
 * Retrieve current balance for a user.
 * If never credited, balance is treated as 0.
 */
export async function getCurrentBalance(
  input: GetBalanceInput
): Promise<BalanceResponse> {
  const { userId } = input;
  if (!userId) throw new Error("userId is required");

  const res = await docClient.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { pk: userId, sk: "BALANCE" },
    })
  );

  const balance =
    typeof res.Item?.balance === "number" ? res.Item.balance : 0;

  return { userId, balance };
}

function parseAmount(str: string): number {
  const amount = Number(str);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("amount must be positive number");
  }
  return amount;
}

/**
 * Credit or Debit in idempotent way.
 */
export async function transact(
  input: TransactInput
): Promise<TransactResponse> {
  const { idempotentKey, userId, type } = input;
  const amount = parseAmount(input.amount);

  if (!idempotentKey) throw new Error("idempotentKey is required");
  if (!userId) throw new Error("userId is required");
  if (!["credit", "debit"].includes(type))
    throw new Error("type must be credit or debit");

  const now = new Date().toISOString();
  const txSk = `TX#${idempotentKey}`;

  // Check idempotency
  const exist = await docClient.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { pk: userId, sk: txSk },
    })
  );

  if (exist.Item) {
    const bal = await getCurrentBalance({ userId });
    return {
      userId,
      balance: bal.balance,
      transaction: {
        idempotentKey,
        amount: exist.Item.amount,
        type: exist.Item.type,
        createdAt: exist.Item.createdAt,
        status: "already_processed",
      },
    };
  }

  const txItems: any[] = [];

  // Balance update
  if (type === "credit") {
    txItems.push({
      Update: {
        TableName: TABLE_NAME,
        Key: { pk: userId, sk: "BALANCE" },
        UpdateExpression:
          "SET balance = if_not_exists(balance, :zero) + :amount, updatedAt = :now",
        ExpressionAttributeValues: {
          ":zero": 0,
          ":amount": amount,
          ":now": now,
        },
      },
    });
  } else {
    // debit
    txItems.push({
      Update: {
        TableName: TABLE_NAME,
        Key: { pk: userId, sk: "BALANCE" },
        UpdateExpression:
          "SET balance = balance - :amount, updatedAt = :now",
        ConditionExpression: "balance >= :amount",
        ExpressionAttributeValues: {
          ":amount": amount,
          ":now": now,
        },
      },
    });
  }

  // Insert tx record
  txItems.push({
    Put: {
      TableName: TABLE_NAME,
      Item: { pk: userId, sk: txSk, amount, type, createdAt: now },
      ConditionExpression:
        "attribute_not_exists(pk) AND attribute_not_exists(sk)",
    },
  });

  try {
    await docClient.send(
      new TransactWriteCommand({
        TransactItems: txItems,
      })
    );
  } catch (err: any) {
    if (err.name === "TransactionCanceledException") {
      const txData = await docClient.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { pk: userId, sk: txSk },
        })
      );

      if (txData.Item) {
        const bal = await getCurrentBalance({ userId });
        return {
          userId,
          balance: bal.balance,
          transaction: {
            idempotentKey,
            amount: txData.Item.amount,
            type: txData.Item.type,
            createdAt: txData.Item.createdAt,
            status: "already_processed",
          },
        };
      }

      throw new Error("INSUFFICIENT_FUNDS");
    }

    throw new Error("TRANSACTION_FAILED");
  }

  const finalBal = await getCurrentBalance({ userId });

  return {
    userId,
    balance: finalBal.balance,
    transaction: {
      idempotentKey,
      amount,
      type,
      createdAt: now,
      status: "processed",
    },
  };
}
