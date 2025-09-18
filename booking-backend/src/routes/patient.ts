import { Router } from "express";
import controllers from "@controllers";

const router = Router();

router.get("/slots", controllers.patient.slots);
router.post("/book", controllers.patient.book);
router.get("/days", controllers.patient.days);

export default router;
