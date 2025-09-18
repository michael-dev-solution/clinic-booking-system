import { Request, Response } from "express";
import db from "../utils/db";

const listAppointments = async (req: Request, res: Response) => {
  try {
    const items = await db.booking.findMany({ orderBy: { time: "asc" } });
    const serialized = items.map((it) => ({
      ...it,
      // Prisma BigInt -> number for JSON
      time: Number(it.time as unknown as bigint),
    }));
    res.json({ appointments: serialized });
  } catch (err) {
    res.status(500).json({ error: "Failed to load appointments" });
  }
};

export default {
  listAppointments,
};

