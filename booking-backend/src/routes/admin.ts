import { Router } from "express";
import controllers from "@controllers";

const router = Router();

router.get("/appointments", controllers.admin.listAppointments);

export default router;

