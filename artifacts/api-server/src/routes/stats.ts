import { Router, type IRouter } from "express";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { db, tasksTable, focusSessionsTable } from "@workspace/db";
import { GetTodayStatsResponse, GetWeeklyStatsResponseItem } from "@workspace/api-zod";
import { getAuthenticatedUserId } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.get("/stats/today", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  // Tasks stats for today (due today or completed today)
  const allTasks = await db.select().from(tasksTable).where(eq(tasksTable.userId, userId));
  const todayDate = new Date().toISOString().split("T")[0];

  const tasksTotal = allTasks.filter(
    (t) => !t.completed || (t.completedAt && t.completedAt >= todayStart && t.completedAt <= todayEnd)
  ).length;

  const tasksCompleted = allTasks.filter(
    (t) => t.completed && t.completedAt && t.completedAt >= todayStart && t.completedAt <= todayEnd
  ).length;

  // Focus sessions today
  const todaySessions = await db
    .select()
    .from(focusSessionsTable)
    .where(
      and(
        eq(focusSessionsTable.userId, userId),
        eq(focusSessionsTable.completed, true),
        eq(focusSessionsTable.type, "focus"),
        gte(focusSessionsTable.startedAt, todayStart),
        lte(focusSessionsTable.startedAt, todayEnd)
      )
    );

  const focusMinutes = todaySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const sessionsCompleted = todaySessions.length;

  // Calculate streak: consecutive days with at least one completed focus session
  // Get all distinct dates with completed focus sessions, ordered desc
  const streakRows = await db
    .select({
      date: sql<string>`DATE(${focusSessionsTable.startedAt})`.as("date"),
    })
    .from(focusSessionsTable)
    .where(
      and(
        eq(focusSessionsTable.userId, userId),
        eq(focusSessionsTable.completed, true),
        eq(focusSessionsTable.type, "focus")
      )
    )
    .groupBy(sql`DATE(${focusSessionsTable.startedAt})`)
    .orderBy(sql`DATE(${focusSessionsTable.startedAt}) DESC`);

  let streak = 0;
  const checkDate = new Date();
  checkDate.setHours(0, 0, 0, 0);

  for (const row of streakRows) {
    const rowDate = new Date(row.date + "T00:00:00");
    const diffDays = Math.round((checkDate.getTime() - rowDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else if (diffDays === 1) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  res.json(
    GetTodayStatsResponse.parse({
      tasksCompleted,
      tasksTotal: Math.max(tasksTotal, tasksCompleted),
      focusMinutes,
      sessionsCompleted,
      currentStreak: streak,
    })
  );
});

router.get("/stats/weekly", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  // Sessions per day
  const sessionRows = await db
    .select({
      date: sql<string>`DATE(${focusSessionsTable.startedAt})`.as("date"),
      focusMinutes: sql<number>`SUM(${focusSessionsTable.durationMinutes})`.as("focus_minutes"),
      sessionsCompleted: sql<number>`COUNT(*)`.as("sessions_completed"),
    })
    .from(focusSessionsTable)
    .where(
      and(
        eq(focusSessionsTable.userId, userId),
        eq(focusSessionsTable.completed, true),
        eq(focusSessionsTable.type, "focus"),
        gte(focusSessionsTable.startedAt, sevenDaysAgo)
      )
    )
    .groupBy(sql`DATE(${focusSessionsTable.startedAt})`);

  // Tasks completed per day
  const taskRows = await db
    .select({
      date: sql<string>`DATE(${tasksTable.completedAt})`.as("date"),
      tasksCompleted: sql<number>`COUNT(*)`.as("tasks_completed"),
    })
    .from(tasksTable)
    .where(
      and(
        eq(tasksTable.userId, userId),
        eq(tasksTable.completed, true),
        gte(tasksTable.completedAt, sevenDaysAgo)
      )
    )
    .groupBy(sql`DATE(${tasksTable.completedAt})`);

  // Merge into 7-day array
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];

    const sessionDay = sessionRows.find((r) => r.date === dateStr);
    const taskDay = taskRows.find((r) => r.date === dateStr);

    result.push({
      date: dateStr,
      focusMinutes: Number(sessionDay?.focusMinutes ?? 0),
      sessionsCompleted: Number(sessionDay?.sessionsCompleted ?? 0),
      tasksCompleted: Number(taskDay?.tasksCompleted ?? 0),
    });
  }

  res.json(result.map((r) => GetWeeklyStatsResponseItem.parse(r)));
});

export default router;
