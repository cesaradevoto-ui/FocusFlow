import { Router, type IRouter } from "express";
import { clerkClient } from "@clerk/express";
import { eq, and } from "drizzle-orm";
import { db, scheduleBlocksTable } from "@workspace/db";
import { getAuthenticatedUserId } from "../middlewares/requireAuth";
import {
  GetScheduleBlocksResponseItem,
  GetTodayScheduleResponseItem,
  CreateScheduleBlockBody,
  CreateScheduleBlockResponse,
  UpdateScheduleBlockParams,
  UpdateScheduleBlockBody,
  UpdateScheduleBlockResponse,
  DeleteScheduleBlockParams,
  GetGoogleCalendarEventsQueryParams,
  GetGoogleCalendarEventsResponse,
} from "@workspace/api-zod";

const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";

type GoogleEventListResponse = {
  items?: Array<{
    id?: string;
    summary?: string;
    htmlLink?: string;
    start?: { date?: string; dateTime?: string };
    end?: { date?: string; dateTime?: string };
    organizer?: { displayName?: string; email?: string };
  }>;
  nextPageToken?: string;
};

function parseBlock(block: { daysOfWeek: string; [key: string]: unknown }) {
  return {
    ...block,
    daysOfWeek: JSON.parse(block.daysOfWeek as string) as number[],
  };
}

const router: IRouter = Router();

router.get("/schedule", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const blocks = await db
    .select()
    .from(scheduleBlocksTable)
    .where(eq(scheduleBlocksTable.userId, userId))
    .orderBy(scheduleBlocksTable.startTime);

  res.json(blocks.map((b) => GetScheduleBlocksResponseItem.parse(parseBlock(b))));
});

router.post("/schedule", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const parsed = CreateScheduleBlockBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { daysOfWeek, ...rest } = parsed.data;
  const [block] = await db
    .insert(scheduleBlocksTable)
    .values({ ...rest, userId, daysOfWeek: JSON.stringify(daysOfWeek) })
    .returning();

  res.status(201).json(CreateScheduleBlockResponse.parse(parseBlock(block)));
});

router.get("/schedule/today", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const today = new Date().getDay(); // 0=Sun, 6=Sat

  const blocks = await db
    .select()
    .from(scheduleBlocksTable)
    .where(eq(scheduleBlocksTable.userId, userId))
    .orderBy(scheduleBlocksTable.startTime);

  const todayBlocks = blocks
    .map(parseBlock)
    .filter((b) => (b.daysOfWeek as number[]).includes(today));

  res.json(todayBlocks.map((b) => GetTodayScheduleResponseItem.parse(b)));
});

router.get("/schedule/google-events", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const query = GetGoogleCalendarEventsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: "Choose a valid calendar date range." });
    return;
  }

  const timeMin = new Date(query.data.timeMin);
  const timeMax = new Date(query.data.timeMax);
  if (Number.isNaN(timeMin.getTime()) || Number.isNaN(timeMax.getTime()) || timeMax <= timeMin) {
    res.status(400).json({ error: "The calendar end date must be after the start date." });
    return;
  }
  if (timeMax.getTime() - timeMin.getTime() > 370 * 24 * 60 * 60 * 1000) {
    res.status(400).json({ error: "Choose a calendar range of one year or less." });
    return;
  }

  try {
    const tokenResponse = await clerkClient.users.getUserOauthAccessToken(userId, "google");
    const oauthToken = tokenResponse.data.find(
      (candidate) => candidate.scopes?.includes(GOOGLE_CALENDAR_SCOPE),
    );

    if (!oauthToken) {
      res.status(403).json({
        error: "Connect Google Calendar and grant read-only calendar permission to import events.",
      });
      return;
    }

    const events: GoogleEventListResponse["items"] = [];
    let pageToken: string | undefined;

    do {
      const params = new URLSearchParams({
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        singleEvents: "true",
        orderBy: "startTime",
        maxResults: "2500",
      });
      if (pageToken) params.set("pageToken", pageToken);

      const googleResponse = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
        { headers: { Authorization: `Bearer ${oauthToken.token}` } },
      );

      if (googleResponse.status === 401 || googleResponse.status === 403) {
        res.status(403).json({
          error: "Google Calendar permission is missing or expired. Reconnect your calendar.",
        });
        return;
      }
      if (googleResponse.status === 429) {
        const retryAfter = googleResponse.headers.get("retry-after");
        if (retryAfter) res.setHeader("Retry-After", retryAfter);
        res.status(429).json({ error: "Google Calendar is temporarily rate limited. Try again shortly." });
        return;
      }
      if (!googleResponse.ok) {
        req.log.warn({ statusCode: googleResponse.status }, "Google Calendar request failed");
        res.status(502).json({ error: "Google Calendar could not be reached. Try refreshing shortly." });
        return;
      }

      const page = (await googleResponse.json()) as GoogleEventListResponse;
      events.push(...(page.items ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken);

    const normalized = events.flatMap((event) => {
      const startValue = event.start?.dateTime ?? event.start?.date;
      const endValue = event.end?.dateTime ?? event.end?.date;
      if (!event.id || !startValue || !endValue) return [];

      const isAllDay = Boolean(event.start?.date);
      if (!isAllDay) {
        const start = new Date(startValue);
        const end = new Date(endValue);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];
      }

      return [{
        id: event.id,
        title: event.summary?.trim() || "Busy",
        start: startValue,
        end: endValue,
        allDay: isAllDay,
        calendarName: event.organizer?.displayName ?? event.organizer?.email ?? "Google Calendar",
        htmlLink: event.htmlLink ?? null,
      }];
    });

    res.json(GetGoogleCalendarEventsResponse.parse(normalized));
  } catch (error) {
    req.log.warn(
      { errorName: error instanceof Error ? error.name : "UnknownError" },
      "Unable to retrieve Google Calendar events",
    );
    res.status(502).json({ error: "Google Calendar could not be reached. Try refreshing shortly." });
  }
});

router.patch("/schedule/:id", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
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
    .where(and(eq(scheduleBlocksTable.id, params.data.id), eq(scheduleBlocksTable.userId, userId)))
    .returning();

  if (!block) {
    res.status(404).json({ error: "Schedule block not found" });
    return;
  }

  res.json(UpdateScheduleBlockResponse.parse(parseBlock(block)));
});

router.delete("/schedule/:id", async (req, res): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  const params = DeleteScheduleBlockParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [block] = await db
    .delete(scheduleBlocksTable)
    .where(and(eq(scheduleBlocksTable.id, params.data.id), eq(scheduleBlocksTable.userId, userId)))
    .returning();

  if (!block) {
    res.status(404).json({ error: "Schedule block not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
