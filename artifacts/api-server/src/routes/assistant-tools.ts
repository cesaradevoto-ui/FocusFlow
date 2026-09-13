import { and, eq } from "drizzle-orm";
import { db, scheduleBlocksTable, tasksTable } from "@workspace/db";
import { z } from "zod";

const taskPriority = z.enum(["low", "medium", "high"]);
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.");
const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM.");
const daysOfWeek = z.array(z.number().int().min(0).max(6)).min(1).max(7);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/).optional();

const taskCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  priority: taskPriority.optional(),
  dueDate: dateString.optional(),
});

const taskUpdateSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  priority: taskPriority.optional(),
  dueDate: dateString.nullable().optional(),
  completed: z.boolean().optional(),
}).refine(({ id: _id, ...updates }) => Object.values(updates).some((value) => value !== undefined), {
  message: "Provide at least one task field to update.",
});

const scheduleCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  startTime: timeString,
  endTime: timeString,
  daysOfWeek,
  color,
  focusModeEnabled: z.boolean().optional(),
}).refine((value) => value.endTime > value.startTime, {
  message: "End time must be after start time.",
});

const scheduleUpdateSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().trim().min(1).max(200).optional(),
  startTime: timeString.optional(),
  endTime: timeString.optional(),
  daysOfWeek: daysOfWeek.optional(),
  color,
  focusModeEnabled: z.boolean().optional(),
}).refine(({ id: _id, ...updates }) => Object.values(updates).some((value) => value !== undefined), {
  message: "Provide at least one schedule field to update.",
});

type ConversationMessage = { role: "user" | "assistant"; content: string };

function hasDeleteConfirmation(messages: ConversationMessage[]): boolean {
  const lastUserIndex = messages.length - 1;
  if (lastUserIndex < 1 || messages[lastUserIndex]?.role !== "user") return false;
  const prior = messages[lastUserIndex - 1];
  if (prior?.role !== "assistant") return false;
  const assistantAsked = /\b(confirm|confirmation|are you sure)\b/i.test(prior.content)
    && /\b(delete|remove)\b/i.test(prior.content);
  const userConfirmed = /\b(yes|confirm|confirmed|do it|go ahead|delete it|remove it)\b/i.test(
    messages[lastUserIndex].content,
  );
  return assistantAsked && userConfirmed;
}

function parseArgs(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Tool arguments were not valid JSON.");
  }
}

function cleanTask(task: typeof tasksTable.$inferSelect) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    completed: task.completed,
    priority: task.priority,
    dueDate: task.dueDate,
  };
}

function cleanBlock(block: typeof scheduleBlocksTable.$inferSelect) {
  return {
    id: block.id,
    title: block.title,
    startTime: block.startTime,
    endTime: block.endTime,
    daysOfWeek: JSON.parse(block.daysOfWeek) as number[],
    color: block.color,
    focusModeEnabled: block.focusModeEnabled,
  };
}

export const assistantTools = [
  {
    type: "function",
    function: {
      name: "list_tasks",
      description: "List the authenticated user's tasks. Use this before changing a task when its ID is unknown.",
      parameters: {
        type: "object",
        properties: {
          completed: { type: "boolean", description: "Optional completion-state filter." },
          priority: { type: "string", enum: ["low", "medium", "high"] },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_task",
      description: "Create a task for the authenticated user.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          priority: { type: "string", enum: ["low", "medium", "high"] },
          dueDate: { type: "string", description: "Date in YYYY-MM-DD format." },
        },
        required: ["title"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_task",
      description: "Edit a task or mark it complete/incomplete for the authenticated user.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "integer" },
          title: { type: "string" },
          description: { type: ["string", "null"] },
          priority: { type: "string", enum: ["low", "medium", "high"] },
          dueDate: { type: ["string", "null"], description: "Date in YYYY-MM-DD format, or null to clear." },
          completed: { type: "boolean" },
        },
        required: ["id"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_task",
      description: "Delete one task. This is destructive and may only be called after the user confirms a preceding confirmation question.",
      parameters: {
        type: "object",
        properties: { id: { type: "integer" } },
        required: ["id"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_schedule_blocks",
      description: "List the authenticated user's recurring weekly schedule blocks. Days use 0=Sunday through 6=Saturday.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "create_schedule_block",
      description: "Create a recurring weekly schedule block for the authenticated user.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          startTime: { type: "string", description: "24-hour HH:MM." },
          endTime: { type: "string", description: "24-hour HH:MM." },
          daysOfWeek: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 } },
          color: { type: "string", description: "Optional six-digit hex color." },
          focusModeEnabled: { type: "boolean" },
        },
        required: ["title", "startTime", "endTime", "daysOfWeek"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_schedule_block",
      description: "Edit one recurring schedule block for the authenticated user.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "integer" },
          title: { type: "string" },
          startTime: { type: "string", description: "24-hour HH:MM." },
          endTime: { type: "string", description: "24-hour HH:MM." },
          daysOfWeek: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 } },
          color: { type: "string" },
          focusModeEnabled: { type: "boolean" },
        },
        required: ["id"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_schedule_block",
      description: "Delete one schedule block. This is destructive and may only be called after the user confirms a preceding confirmation question.",
      parameters: {
        type: "object",
        properties: { id: { type: "integer" } },
        required: ["id"],
        additionalProperties: false,
      },
    },
  },
] as const;

export async function executeAssistantTool(
  name: string,
  rawArguments: string,
  userId: string,
  messages: ConversationMessage[],
): Promise<Record<string, unknown>> {
  try {
    const raw = parseArgs(rawArguments);

    if (name === "list_tasks") {
      const filters = z.object({
        completed: z.boolean().optional(),
        priority: taskPriority.optional(),
      }).parse(raw);
      const conditions = [eq(tasksTable.userId, userId)];
      if (filters.completed !== undefined) conditions.push(eq(tasksTable.completed, filters.completed));
      if (filters.priority) conditions.push(eq(tasksTable.priority, filters.priority));
      const tasks = await db.select().from(tasksTable).where(and(...conditions)).orderBy(tasksTable.createdAt);
      return { ok: true, tasks: tasks.map(cleanTask) };
    }

    if (name === "create_task") {
      const input = taskCreateSchema.parse(raw);
      const [task] = await db.insert(tasksTable).values({ ...input, userId }).returning();
      return { ok: true, task: cleanTask(task) };
    }

    if (name === "update_task") {
      const { id, completed, ...updates } = taskUpdateSchema.parse(raw);
      const values: Record<string, unknown> = { ...updates };
      if (completed !== undefined) {
        values.completed = completed;
        values.completedAt = completed ? new Date() : null;
      }
      const [task] = await db.update(tasksTable).set(values)
        .where(and(eq(tasksTable.id, id), eq(tasksTable.userId, userId))).returning();
      return task ? { ok: true, task: cleanTask(task) } : { ok: false, error: "Task not found." };
    }

    if (name === "delete_task") {
      const { id } = z.object({ id: z.number().int().positive() }).parse(raw);
      if (!hasDeleteConfirmation(messages)) {
        return { ok: false, confirmationRequired: true, error: "Ask the user to confirm this deletion, then wait for their reply." };
      }
      const [task] = await db.delete(tasksTable)
        .where(and(eq(tasksTable.id, id), eq(tasksTable.userId, userId))).returning();
      return task ? { ok: true, deletedTaskId: id } : { ok: false, error: "Task not found." };
    }

    if (name === "list_schedule_blocks") {
      z.object({}).parse(raw);
      const blocks = await db.select().from(scheduleBlocksTable)
        .where(eq(scheduleBlocksTable.userId, userId)).orderBy(scheduleBlocksTable.startTime);
      return { ok: true, scheduleBlocks: blocks.map(cleanBlock) };
    }

    if (name === "create_schedule_block") {
      const { daysOfWeek: days, ...input } = scheduleCreateSchema.parse(raw);
      const [block] = await db.insert(scheduleBlocksTable)
        .values({ ...input, userId, daysOfWeek: JSON.stringify(days) }).returning();
      return { ok: true, scheduleBlock: cleanBlock(block) };
    }

    if (name === "update_schedule_block") {
      const { id, daysOfWeek: days, ...updates } = scheduleUpdateSchema.parse(raw);
      const [existing] = await db.select().from(scheduleBlocksTable)
        .where(and(eq(scheduleBlocksTable.id, id), eq(scheduleBlocksTable.userId, userId)));
      if (!existing) return { ok: false, error: "Schedule block not found." };
      const nextStart = updates.startTime ?? existing.startTime;
      const nextEnd = updates.endTime ?? existing.endTime;
      if (nextEnd <= nextStart) return { ok: false, error: "End time must be after start time." };
      const values: Record<string, unknown> = { ...updates };
      if (days !== undefined) values.daysOfWeek = JSON.stringify(days);
      const [block] = await db.update(scheduleBlocksTable).set(values)
        .where(and(eq(scheduleBlocksTable.id, id), eq(scheduleBlocksTable.userId, userId))).returning();
      return { ok: true, scheduleBlock: cleanBlock(block) };
    }

    if (name === "delete_schedule_block") {
      const { id } = z.object({ id: z.number().int().positive() }).parse(raw);
      if (!hasDeleteConfirmation(messages)) {
        return { ok: false, confirmationRequired: true, error: "Ask the user to confirm this deletion, then wait for their reply." };
      }
      const [block] = await db.delete(scheduleBlocksTable)
        .where(and(eq(scheduleBlocksTable.id, id), eq(scheduleBlocksTable.userId, userId))).returning();
      return block ? { ok: true, deletedScheduleBlockId: id } : { ok: false, error: "Schedule block not found." };
    }

    return { ok: false, error: "Unknown assistant tool." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues.map((issue) => issue.message).join(" ") };
    }
    return { ok: false, error: "The requested action could not be completed." };
  }
}