import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const restrictionsTable = pgTable("restrictions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRestrictionSchema = createInsertSchema(restrictionsTable).omit({ id: true, createdAt: true });
export type InsertRestriction = z.infer<typeof insertRestrictionSchema>;
export type Restriction = typeof restrictionsTable.$inferSelect;
