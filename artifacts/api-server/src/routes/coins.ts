import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, userDataTable, purchasesTable } from "@workspace/db";
import { PurchaseItemBody, PurchaseItemResponse, GetCoinsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

async function getOrCreateUserData() {
  const [existing] = await db.select().from(userDataTable).limit(1);
  if (existing) return existing;
  const [created] = await db.insert(userDataTable).values({ coins: 0 }).returning();
  return created;
}

async function getOwnedItemIds(): Promise<string[]> {
  const purchases = await db.select({ itemId: purchasesTable.itemId }).from(purchasesTable);
  return purchases.map((p) => p.itemId);
}

router.get("/coins", async (_req, res): Promise<void> => {
  const userData = await getOrCreateUserData();
  const ownedItems = await getOwnedItemIds();
  res.json(GetCoinsResponse.parse({ coins: userData.coins, ownedItems }));
});

router.post("/coins/purchase", async (req, res): Promise<void> => {
  const parsed = PurchaseItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { itemId, cost } = parsed.data;
  const userData = await getOrCreateUserData();

  const [existingPurchase] = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.itemId, itemId));
  if (existingPurchase) {
    res.status(400).json({ error: "Item already owned" });
    return;
  }

  if (userData.coins < cost) {
    res.status(400).json({ error: "Insufficient coin balance" });
    return;
  }

  const [updated] = await db
    .update(userDataTable)
    .set({ coins: sql`${userDataTable.coins} - ${cost}` })
    .where(eq(userDataTable.id, userData.id))
    .returning();
  await db.insert(purchasesTable).values({ itemId });

  const ownedItems = await getOwnedItemIds();
  res.json(PurchaseItemResponse.parse({ coins: updated.coins, ownedItems }));
});

export async function awardCoins(amount: number): Promise<void> {
  if (amount <= 0) return;
  const userData = await getOrCreateUserData();
  await db
    .update(userDataTable)
    .set({ coins: sql`${userDataTable.coins} + ${amount}` })
    .where(eq(userDataTable.id, userData.id));
}

export default router;
