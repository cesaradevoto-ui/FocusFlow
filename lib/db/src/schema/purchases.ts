import { pgTable, serial, text, timestamp, index, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const purchasesTable = pgTable("purchases", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  itemId: text("item_id").notNull(),
  purchasedAt: timestamp("purchased_at").notNull().defaultNow(),
}, (table) => [
  index("purchases_user_id_idx").on(table.userId),
  unique("purchases_user_id_item_id_unique").on(table.userId, table.itemId),
]);

export const insertPurchaseSchema = createInsertSchema(purchasesTable).omit({ id: true, userId: true, purchasedAt: true });
export type InsertPurchase = z.infer<typeof insertPurchaseSchema>;
export type Purchase = typeof purchasesTable.$inferSelect;
