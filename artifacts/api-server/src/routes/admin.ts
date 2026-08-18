import { Router, type IRouter } from "express";
import { awardCoins } from "./coins";

const router: IRouter = Router();

const ADMIN_PASSWORD = "12345";
const AWARD_AMOUNT = 1000;

router.post("/admin/award", async (req, res): Promise<void> => {
  const { password } = req.body ?? {};

  if (password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Incorrect password." });
    return;
  }

  await awardCoins(AWARD_AMOUNT);
  res.json({ awarded: AWARD_AMOUNT });
});

export default router;
