import express from "express";
import injectVariants from "../services/injectVariants.js";

const router = express.Router();

router.post("/", async (req, res) => {
  const { token, fileKey } = req.body;
  await injectVariants({ token, fileKey, res });
});

export default router;
