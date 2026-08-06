import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, focusSessionsTable, tasksTable } from "@workspace/db";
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

router.get("/sessions", async (_req, res): Promise<void> => {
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
    .leftJoin(tasksTable, eq(focusSessionsTable.taskId, tasksTable.id))
    .orderBy(desc(focusSessionsTable.startedAt));

  res.json(sessions.map((s) => GetSessionsResponseItem.parse(s)));
});

router.post("/sessions", async (req, res): Promise<void> => {
  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [session] = await db
    .insert(focusSessionsTable)
    .values(parsed.data)
    .returning();

  res.status(201).json(CreateSessionResponse.parse({ ...session, taskTitle: null }));
});

router.get("/sessions/recent", async (_req, res): Promise<void> => {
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
    .leftJoin(tasksTable, eq(focusSessionsTable.taskId, tasksTable.id))
    .where(eq(focusSessionsTable.completed, true))
    .orderBy(desc(focusSessionsTable.startedAt))
    .limit(10);

  res.json(sessions.map((s) => GetRecentSessionsResponseItem.parse(s)));
});

router.patch("/sessions/:id", async (req, res): Promise<void> => {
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
    .where(eq(focusSessionsTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const [session] = await db
    .update(focusSessionsTable)
    .set(updateData)
    .where(eq(focusSessionsTable.id, params.data.id))
    .returning();

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  // Award coins only on the transition to completed (idempotent)
  if (!existing.completed && session.completed && session.completedAt && session.type === "focus") {
    await awardCoins(Math.floor(session.durationMinutes / 5));
  }

  // Fetch task title if linked
  let taskTitle: string | null = null;
  if (session.taskId) {
    const [task] = await db
      .select({ title: tasksTable.title })
      .from(tasksTable)
      .where(eq(tasksTable.id, session.taskId));
    taskTitle = task?.title ?? null;
  }

  res.json(UpdateSessionResponse.parse({ ...session, taskTitle }));
});

export default router;
