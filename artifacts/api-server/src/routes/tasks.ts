import { Router, type IRouter } from "express";
import { eq, and, lte, isNull, or, isNotNull } from "drizzle-orm";
import { db, tasksTable } from "@workspace/db";
import { getAuthenticatedUserId } from "../middlewares/requireAuth";
import {
  GetTasksQueryParams,
  GetTasksResponseItem,
  CreateTaskBody,
  CreateTaskResponse,
  GetTaskParams,
  GetTaskResponse,
  UpdateTaskParams,
  UpdateTaskBody,
  UpdateTaskResponse,
  DeleteTaskParams,
  ToggleTaskCompleteParams,
  ToggleTaskCompleteBody,
  ToggleTaskCompleteResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/tasks", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const params = GetTasksQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const conditions = [eq(tasksTable.userId, userId)];
  if (params.data.completed !== undefined) {
    conditions.push(eq(tasksTable.completed, params.data.completed));
  }
  if (params.data.priority) {
    conditions.push(eq(tasksTable.priority, params.data.priority));
  }

  const tasks = await db
    .select()
    .from(tasksTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(tasksTable.createdAt);

  res.json(tasks.map((t) => GetTasksResponseItem.parse(t)));
});

router.post("/tasks", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { dueDate, ...rest } = parsed.data;
  const [task] = await db
    .insert(tasksTable)
    .values({ ...rest, userId, dueDate: dueDate instanceof Date ? dueDate.toISOString().split("T")[0] : dueDate })
    .returning();
  res.status(201).json(CreateTaskResponse.parse(task));
});

router.get("/tasks/today", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const today = new Date().toISOString().split("T")[0];

  const tasks = await db
    .select()
    .from(tasksTable)
    .where(
      and(
        eq(tasksTable.userId, userId),
        eq(tasksTable.completed, false),
        or(lte(tasksTable.dueDate, today), isNull(tasksTable.dueDate))
      )
    )
    .orderBy(tasksTable.dueDate);

  res.json(tasks.map((t) => GetTasksResponseItem.parse(t)));
});

router.get("/tasks/:id", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const params = GetTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [task] = await db
    .select()
    .from(tasksTable)
    .where(and(eq(tasksTable.id, params.data.id), eq(tasksTable.userId, userId)));

  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.json(GetTaskResponse.parse(task));
});

router.patch("/tasks/:id", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const params = UpdateTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { dueDate: updateDueDate, ...updateRest } = parsed.data;
  const updateData: Record<string, unknown> = { ...updateRest };
  if (updateDueDate !== undefined) {
    updateData.dueDate = updateDueDate instanceof Date ? updateDueDate.toISOString().split("T")[0] : updateDueDate;
  }

  const [task] = await db
    .update(tasksTable)
    .set(updateData)
    .where(and(eq(tasksTable.id, params.data.id), eq(tasksTable.userId, userId)))
    .returning();

  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.json(UpdateTaskResponse.parse(task));
});

router.delete("/tasks/:id", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const params = DeleteTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [task] = await db
    .delete(tasksTable)
    .where(and(eq(tasksTable.id, params.data.id), eq(tasksTable.userId, userId)))
    .returning();

  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.sendStatus(204);
});

router.patch("/tasks/:id/complete", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const params = ToggleTaskCompleteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = ToggleTaskCompleteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const completedAt = parsed.data.completed ? new Date() : null;

  const [task] = await db
    .update(tasksTable)
    .set({ completed: parsed.data.completed, completedAt })
    .where(and(eq(tasksTable.id, params.data.id), eq(tasksTable.userId, userId)))
    .returning();

  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.json(ToggleTaskCompleteResponse.parse(task));
});

export default router;
