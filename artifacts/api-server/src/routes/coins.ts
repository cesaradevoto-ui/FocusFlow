import { Router, type IRouter } from "express";
import { eq, and, sql } from "drizzle-orm";
import { db, userDataTable, purchasesTable } from "@workspace/db";
import { PurchaseItemBody, PurchaseItemResponse, GetCoinsResponse } from "@workspace/api-zod";
import { getAuthenticatedUserId } from "../middlewares/requireAuth";

const router: IRouter = Router();

export async function getOrCreateUserData(userId: string) {
  const [existing] = await db.select().from(userDataTable).where(eq(userDataTable.userId, userId));
  if (existing) return existing;
  const [created] = await db
    .insert(userDataTable)
    .values({ userId, coins: 0 })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  const [concurrentUserData] = await db
    .select()
    .from(userDataTable)
    .where(eq(userDataTable.userId, userId));
  if (!concurrentUserData) throw new Error("Unable to create user data");
  return concurrentUserData;
}

export async function getOwnedItemIds(userId: string): Promise<string[]> {
  const purchases = await db
    .select({ itemId: purchasesTable.itemId })
    .from(purchasesTable)
    .where(eq(purchasesTable.userId, userId));
  return purchases.map((p) => p.itemId);
}

router.get("/coins", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const userData = await getOrCreateUserData(userId);
  const ownedItems = await getOwnedItemIds(userId);
  res.json(GetCoinsResponse.parse({ coins: userData.coins, ownedItems }));
});

router.post("/coins/purchase", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const parsed = PurchaseItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { itemId, cost } = parsed.data;
  const userData = await getOrCreateUserData(userId);

  const [existingPurchase] = await db
    .select()
    .from(purchasesTable)
    .where(and(eq(purchasesTable.userId, userId), eq(purchasesTable.itemId, itemId)));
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
    .where(and(eq(userDataTable.id, userData.id), eq(userDataTable.userId, userId)))
    .returning();
  await db.insert(purchasesTable).values({ userId, itemId });

  const ownedItems = await getOwnedItemIds(userId);
  res.json(PurchaseItemResponse.parse({ coins: updated.coins, ownedItems }));
});

export async function awardCoins(userId: string, amount: number): Promise<void> {
  if (amount <= 0) return;
  const userData = await getOrCreateUserData(userId);
  await db
    .update(userDataTable)
    .set({ coins: sql`${userDataTable.coins} + ${amount}` })
    .where(and(eq(userDataTable.id, userData.id), eq(userDataTable.userId, userId)));
}

export default router;
