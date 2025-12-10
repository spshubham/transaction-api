import express from "express";
import bodyParser from "body-parser";
import { getCurrentBalance, transact } from "./balanceService";

const app = express();
app.use(bodyParser.json());

// API #1: Get Balance
app.get("/balance/:userId", async (req, res) => {
  try {
    const result = await getCurrentBalance({ userId: req.params.userId });
    res.json(result);
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message || "Internal Server Error" });
  }
});

// API #2: Credit / Debit
app.post("/transact", async (req, res) => {
  try {
    const { idempotentKey, userId, amount, type } = req.body;

    const result = await transact({
      idempotentKey,
      userId,
      amount,
      type,
    });

    res.json(result);
  } catch (err: any) {
    console.error(err);

    if (err.message === "INSUFFICIENT_FUNDS") {
      return res.status(400).json({ error: "INSUFFICIENT_FUNDS" });
    }

    res.status(500).json({ error: err.message || "Internal Server Error" });
  }
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
