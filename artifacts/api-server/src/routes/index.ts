import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tasksRouter from "./tasks";
import sessionsRouter from "./sessions";
import scheduleRouter from "./schedule";
import restrictionsRouter from "./restrictions";
import statsRouter from "./stats";
import coinsRouter from "./coins";
import adminRouter from "./admin";
import assistantRouter from "./assistant";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(requireAuth);
router.use(assistantRouter);
router.use(tasksRouter);
router.use(sessionsRouter);
router.use(scheduleRouter);
router.use(restrictionsRouter);
router.use(statsRouter);
router.use(coinsRouter);
router.use(adminRouter);

export default router;
