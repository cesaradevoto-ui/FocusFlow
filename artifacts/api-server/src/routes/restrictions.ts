import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, restrictionsTable } from "@workspace/db";
import {
  GetRestrictionsResponseItem,
  CreateRestrictionBody,
  CreateRestrictionResponse,
  UpdateRestrictionParams,
  UpdateRestrictionBody,
  UpdateRestrictionResponse,
  DeleteRestrictionParams,
  ToggleRestrictionParams,
  ToggleRestrictionBody,
  ToggleRestrictionResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/restrictions", async (_req, res): Promise<void> => {
  const restrictions = await db
    .select()
    .from(restrictionsTable)
    .orderBy(restrictionsTable.createdAt);

  res.json(restrictions.map((r) => GetRestrictionsResponseItem.parse(r)));
});

router.post("/restrictions", async (req, res): Promise<void> => {
  const parsed = CreateRestrictionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [restriction] = await db
    .insert(restrictionsTable)
    .values(parsed.data)
    .returning();

  res.status(201).json(CreateRestrictionResponse.parse(restriction));
});

router.patch("/restrictions/:id", async (req, res): Promise<void> => {
  const params = UpdateRestrictionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateRestrictionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [restriction] = await db
    .update(restrictionsTable)
    .set(parsed.data)
    .where(eq(restrictionsTable.id, params.data.id))
    .returning();

  if (!restriction) {
    res.status(404).json({ error: "Restriction not found" });
    return;
  }

  res.json(UpdateRestrictionResponse.parse(restriction));
});

router.delete("/restrictions/:id", async (req, res): Promise<void> => {
  const params = DeleteRestrictionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [restriction] = await db
    .delete(restrictionsTable)
    .where(eq(restrictionsTable.id, params.data.id))
    .returning();

  if (!restriction) {
    res.status(404).json({ error: "Restriction not found" });
    return;
  }

  res.sendStatus(204);
});

router.patch("/restrictions/:id/toggle", async (req, res): Promise<void> => {
  const params = ToggleRestrictionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = ToggleRestrictionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [restriction] = await db
    .update(restrictionsTable)
    .set({ isActive: parsed.data.isActive })
    .where(eq(restrictionsTable.id, params.data.id))
    .returning();

  if (!restriction) {
    res.status(404).json({ error: "Restriction not found" });
    return;
  }

  res.json(ToggleRestrictionResponse.parse(restriction));
});

export default router;
