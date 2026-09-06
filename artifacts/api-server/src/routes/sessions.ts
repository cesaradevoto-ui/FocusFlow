import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, focusSessionsTable, tasksTable } from "@workspace/db";
import { getAuthenticatedUserId } from "../middlewares/requireAuth";
import {
  CreateSessionBody,
  CreateSessionResponse,
  GetSessionsResponseItem,
  GetRecentSessionsResponseItem,
  UpdateSessionParams,
  UpdateSessionBody,
  UpdateSessionResponse,
} from "@workspace/api-zod";
import { awardCoins } from "./coins";

const router: IRouter = Router();

router.get("/sessions", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const sessions = await db
    .select({
      id: focusSessionsTable.id,
      type: focusSessionsTable.type,
      durationMinutes: focusSessionsTable.durationMinutes,
      completed: focusSessionsTable.completed,
      taskId: focusSessionsTable.taskId,
      taskTitle: tasksTable.title,
      startedAt: focusSessionsTable.startedAt,
      completedAt: focusSessionsTable.completedAt,
    })
    .from(focusSessionsTable)
    .leftJoin(tasksTable, and(eq(focusSessionsTable.taskId, tasksTable.id), eq(tasksTable.userId, userId)))
    .where(eq(focusSessionsTable.userId, userId))
    .orderBy(desc(focusSessionsTable.startedAt));

  res.json(sessions.map((s) => GetSessionsResponseItem.parse(s)));
});

router.post("/sessions", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (parsed.data.taskId) {
    const [task] = await db
      .select({ id: tasksTable.id })
      .from(tasksTable)
      .where(and(eq(tasksTable.id, parsed.data.taskId), eq(tasksTable.userId, userId)));
    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }
  }

  const [session] = await db
    .insert(focusSessionsTable)
    .values({ ...parsed.data, userId })
    .returning();

  res.status(201).json(CreateSessionResponse.parse({ ...session, taskTitle: null }));
});

router.get("/sessions/recent", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const sessions = await db
    .select({
      id: focusSessionsTable.id,
      type: focusSessionsTable.type,
      durationMinutes: focusSessionsTable.durationMinutes,
      completed: focusSessionsTable.completed,
      taskId: focusSessionsTable.taskId,
      taskTitle: tasksTable.title,
      startedAt: focusSessionsTable.startedAt,
      completedAt: focusSessionsTable.completedAt,
    })
    .from(focusSessionsTable)
    .leftJoin(tasksTable, and(eq(focusSessionsTable.taskId, tasksTable.id), eq(tasksTable.userId, userId)))
    .where(and(eq(focusSessionsTable.userId, userId), eq(focusSessionsTable.completed, true)))
    .orderBy(desc(focusSessionsTable.startedAt))
    .limit(10);

  res.json(sessions.map((s) => GetRecentSessionsResponseItem.parse(s)));
});

router.patch("/sessions/:id", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const params = UpdateSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.completed !== undefined) updateData.completed = parsed.data.completed;
  if (parsed.data.completedAt !== undefined) {
    updateData.completedAt = parsed.data.completedAt ? new Date(parsed.data.completedAt) : null;
  }

  const [existing] = await db
    .select({ completed: focusSessionsTable.completed })
    .from(focusSessionsTable)
    .where(and(eq(focusSessionsTable.id, params.data.id), eq(focusSessionsTable.userId, userId)));

  if (!existing) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const [session] = await db
    .update(focusSessionsTable)
    .set(updateData)
    .where(and(eq(focusSessionsTable.id, params.data.id), eq(focusSessionsTable.userId, userId)))
    .returning();

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  // Award coins only on the transition to completed (idempotent)
  if (!existing.completed && session.completed && session.completedAt && session.type === "focus") {
    await awardCoins(userId, Math.floor(session.durationMinutes / 5));
  }

  // Fetch task title if linked
  let taskTitle: string | null = null;
  if (session.taskId) {
    const [task] = await db
      .select({ title: tasksTable.title })
      .from(tasksTable)
      .where(and(eq(tasksTable.id, session.taskId), eq(tasksTable.userId, userId)));
    taskTitle = task?.title ?? null;
  }

  res.json(UpdateSessionResponse.parse({ ...session, taskTitle }));
});

export default router;
