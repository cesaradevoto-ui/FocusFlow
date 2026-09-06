import { getAuth } from "@clerk/express";
import type { Request, RequestHandler } from "express";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export function getAuthenticatedUserId(req: Request): string {
  if (!req.userId) {
    throw new Error("Authenticated user ID is missing");
  }
  return req.userId;
}

export const requireAuth: RequestHandler = (req, res, next) => {
  const auth = getAuth(req);
  const claimUserId = auth.sessionClaims?.userId;
  const userId = typeof claimUserId === "string" ? claimUserId : auth.userId;

  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  req.userId = userId;
  next();
};