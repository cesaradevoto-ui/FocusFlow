import { pgTable, serial, text, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const restrictionsTable = pgTable("restrictions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  url: text("url"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("restrictions_user_id_idx").on(table.userId),
]);

export const insertRestrictionSchema = createInsertSchema(restrictionsTable).omit({ id: true, userId: true, createdAt: true });
export type InsertRestriction = z.infer<typeof insertRestrictionSchema>;
export type Restriction = typeof restrictionsTable.$inferSelect;
