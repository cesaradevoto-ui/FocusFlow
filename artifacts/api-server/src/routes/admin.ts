import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, userDataTable } from "@workspace/db";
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

router.post("/admin/trash", async (_req, res): Promise<void> => {
  const [existing] = await db.select().from(userDataTable).limit(1);
  if (!existing) {
    res.json({ coins: 0 });
    return;
  }

  const [updated] = await db
    .update(userDataTable)
    .set({ coins: 0 })
    .where(eq(userDataTable.id, existing.id))
    .returning();

  res.json({ coins: updated.coins });
});

export default router;
