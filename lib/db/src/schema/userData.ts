import { pgTable, serial, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const userDataTable = pgTable("user_data", {
  id: serial("id").primaryKey(),
  coins: integer("coins").notNull().default(0),
});

export const insertUserDataSchema = createInsertSchema(userDataTable).omit({ id: true });
export type InsertUserData = z.infer<typeof insertUserDataSchema>;
export type UserData = typeof userDataTable.$inferSelect;
