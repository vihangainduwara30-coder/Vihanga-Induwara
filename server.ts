import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Mock database for user balance
  let userBalance = 5000; // Starting with 5000 LKR

  // API Routes
  app.get("/api/balance", (req, res) => {
    res.json({ balance: userBalance });
  });

  app.post("/api/bet", (req, res) => {
    const { amount, type } = req.body;
    if (typeof amount !== "number" || amount <= 0) {
      return res.status(400).json({ error: "Invalid bet amount" });
    }
    if (amount > userBalance) {
      return res.status(400).json({ error: "Insufficient balance" });
    }

    userBalance -= amount;
    res.json({ balance: userBalance, message: `Bet of ₨ ${amount} placed on ${type}` });
  });

  app.post("/api/win", (req, res) => {
    const { amount } = req.body;
    if (typeof amount !== "number" || amount <= 0) {
      return res.status(400).json({ error: "Invalid win amount" });
    }
    
    userBalance += amount;
    res.json({ balance: userBalance, message: `Won ₨ ${amount}!` });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
