import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, restrictionsTable } from "@workspace/db";
import { getAuthenticatedUserId } from "../middlewares/requireAuth";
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

router.get("/restrictions", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const restrictions = await db
    .select()
    .from(restrictionsTable)
    .where(eq(restrictionsTable.userId, userId))
    .orderBy(restrictionsTable.createdAt);

  res.json(restrictions.map((r) => GetRestrictionsResponseItem.parse(r)));
});

router.post("/restrictions", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const parsed = CreateRestrictionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [restriction] = await db
    .insert(restrictionsTable)
    .values({ ...parsed.data, userId })
    .returning();

  res.status(201).json(CreateRestrictionResponse.parse(restriction));
});

router.patch("/restrictions/:id", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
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
    .where(and(eq(restrictionsTable.id, params.data.id), eq(restrictionsTable.userId, userId)))
    .returning();

  if (!restriction) {
    res.status(404).json({ error: "Restriction not found" });
    return;
  }

  res.json(UpdateRestrictionResponse.parse(restriction));
});

router.delete("/restrictions/:id", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const params = DeleteRestrictionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [restriction] = await db
    .delete(restrictionsTable)
    .where(and(eq(restrictionsTable.id, params.data.id), eq(restrictionsTable.userId, userId)))
    .returning();

  if (!restriction) {
    res.status(404).json({ error: "Restriction not found" });
    return;
  }

  res.sendStatus(204);
});

router.patch("/restrictions/:id/toggle", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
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
    .where(and(eq(restrictionsTable.id, params.data.id), eq(restrictionsTable.userId, userId)))
    .returning();

  if (!restriction) {
    res.status(404).json({ error: "Restriction not found" });
    return;
  }

  res.json(ToggleRestrictionResponse.parse(restriction));
});

export default router;
