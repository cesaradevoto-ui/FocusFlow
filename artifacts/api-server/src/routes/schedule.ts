import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, scheduleBlocksTable } from "@workspace/db";
import {
  GetScheduleBlocksResponseItem,
  GetTodayScheduleResponseItem,
  CreateScheduleBlockBody,
  CreateScheduleBlockResponse,
  UpdateScheduleBlockParams,
  UpdateScheduleBlockBody,
  UpdateScheduleBlockResponse,
  DeleteScheduleBlockParams,
} from "@workspace/api-zod";

function parseBlock(block: { daysOfWeek: string; [key: string]: unknown }) {
  return {
    ...block,
    daysOfWeek: JSON.parse(block.daysOfWeek as string) as number[],
  };
}

const router: IRouter = Router();

router.get("/schedule", async (_req, res): Promise<void> => {
  const blocks = await db
    .select()
    .from(scheduleBlocksTable)
    .orderBy(scheduleBlocksTable.startTime);

  res.json(blocks.map((b) => GetScheduleBlocksResponseItem.parse(parseBlock(b))));
});

router.post("/schedule", async (req, res): Promise<void> => {
  const parsed = CreateScheduleBlockBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { daysOfWeek, ...rest } = parsed.data;
  const [block] = await db
    .insert(scheduleBlocksTable)
    .values({ ...rest, daysOfWeek: JSON.stringify(daysOfWeek) })
    .returning();

  res.status(201).json(CreateScheduleBlockResponse.parse(parseBlock(block)));
});

router.get("/schedule/today", async (_req, res): Promise<void> => {
  const today = new Date().getDay(); // 0=Sun, 6=Sat

  const blocks = await db
    .select()
    .from(scheduleBlocksTable)
    .orderBy(scheduleBlocksTable.startTime);

  const todayBlocks = blocks
    .map(parseBlock)
    .filter((b) => (b.daysOfWeek as number[]).includes(today));

  res.json(todayBlocks.map((b) => GetTodayScheduleResponseItem.parse(b)));
});

router.patch("/schedule/:id", async (req, res): Promise<void> => {
  const params = UpdateScheduleBlockParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateScheduleBlockBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { daysOfWeek, ...rest } = parsed.data;
  const updateData: Record<string, unknown> = { ...rest };
  if (daysOfWeek !== undefined) {
    updateData.daysOfWeek = JSON.stringify(daysOfWeek);
  }

  const [block] = await db
    .update(scheduleBlocksTable)
    .set(updateData)
    .where(eq(scheduleBlocksTable.id, params.data.id))
    .returning();

  if (!block) {
    res.status(404).json({ error: "Schedule block not found" });
    return;
  }

  res.json(UpdateScheduleBlockResponse.parse(parseBlock(block)));
});

router.delete("/schedule/:id", async (req, res): Promise<void> => {
  const params = DeleteScheduleBlockParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [block] = await db
    .delete(scheduleBlocksTable)
    .where(eq(scheduleBlocksTable.id, params.data.id))
    .returning();

  if (!block) {
    res.status(404).json({ error: "Schedule block not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
