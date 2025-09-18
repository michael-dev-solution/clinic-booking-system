import { Router } from "express";
import patient from "./patient";
import admin from "./admin";

const router = Router();

router.use("/patient", patient);
router.use("/admin", admin);

export default router;
