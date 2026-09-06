import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, userDataTable } from "@workspace/db";
import { awardCoins, getOrCreateUserData } from "./coins";
import { getAuthenticatedUserId } from "../middlewares/requireAuth";

const router: IRouter = Router();

const ADMIN_PASSWORD = "12345";
const AWARD_AMOUNT = 1000;

router.post("/admin/award", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const { password } = req.body ?? {};

  if (password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Incorrect password." });
    return;
  }

  await awardCoins(userId, AWARD_AMOUNT);
  res.json({ awarded: AWARD_AMOUNT });
});

router.post("/admin/trash", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const existing = await getOrCreateUserData(userId);

  const [updated] = await db
    .update(userDataTable)
    .set({ coins: 0 })
    .where(and(eq(userDataTable.id, existing.id), eq(userDataTable.userId, userId)))
    .returning();

  res.json({ coins: updated.coins });
});

export default router;
