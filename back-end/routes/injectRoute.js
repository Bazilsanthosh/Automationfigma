// injectRoute.js
import express from "express";
import injectVariants from "../services/injectVariants.js";
const router = express.Router();
router.post("/", async (req, res) => {
  const { token, fileKey } = req.body;

  if (!token || !fileKey) {
    return res.status(400).send("Missing Figma token or file key");
  }

  try {
    await injectVariants({ token, fileKey });
    res.status(200).send("Components injected successfully");
  } catch (error) {
    console.error("Injection error:", error);
    res.status(500).send("Failed to inject components");
  }
});

export default router;
