import { pgTable, serial, text, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const scheduleBlocksTable = pgTable("schedule_blocks", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  title: text("title").notNull(),
  startTime: text("start_time").notNull(), // HH:MM
  endTime: text("end_time").notNull(),     // HH:MM
  daysOfWeek: text("days_of_week").notNull(), // JSON-encoded int[]
  color: text("color").notNull().default("#6366f1"),
  focusModeEnabled: boolean("focus_mode_enabled").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("schedule_blocks_user_id_idx").on(table.userId),
]);

export const insertScheduleBlockSchema = createInsertSchema(scheduleBlocksTable).omit({ id: true, userId: true, createdAt: true });
export type InsertScheduleBlock = z.infer<typeof insertScheduleBlockSchema>;
export type ScheduleBlock = typeof scheduleBlocksTable.$inferSelect;
