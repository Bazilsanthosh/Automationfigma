// index.js
import express from "express";
import cors from "cors";
import injectRoute from "./routes/injectRoute.js";

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/inject-variants", injectRoute);

// Server start
app.listen(PORT, () => {
  console.log(`🚀 Backend running at http://localhost:${PORT}`);
});
