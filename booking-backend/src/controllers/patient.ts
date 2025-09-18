import { Request, Response } from "express";
import db from "../utils/db";
import { z } from "zod";
import { fromZonedTime, toZonedTime, formatInTimeZone } from "date-fns-tz";
import {
  createTransportFromEnv,
  sendBookingConfirmation,
} from "../utils/mailer";

// Configuration: clinic working hours and slot duration
const CLINIC_TIMEZONE = process.env.CLINIC_TZ || "UTC"; // configurable default timezone
const SLOT_MINUTES = 30;
const WORK_START_HOUR = 9; // 09:00
const WORK_END_HOUR = 17; // 17:00
const DEFAULT_DAYS_AHEAD = 14;
const MAX_DAYS_AHEAD = 365;

function generateDailySlots(dateUtc: number): number[] {
  const local = new Date(dateUtc);
  // Convert the given UTC date to the clinic timezone, build local-day slots, then convert back to UTC
  const localStart = new Date(
    local.getFullYear(),
    local.getMonth(),
    local.getDate(),
    WORK_START_HOUR,
    0,
    0,
    0
  );
  const localEnd = new Date(
    local.getFullYear(),
    local.getMonth(),
    local.getDate(),
    WORK_END_HOUR,
    0,
    0,
    0
  );
  const slots: number[] = [];
  for (
    let t = localStart.getTime();
    t < localEnd.getTime();
    t += SLOT_MINUTES * 60 * 1000
  ) {
    slots.push(t);
  }
  return slots;
}

function getDaysAheadFromEnv(): number {
  const envVal = process.env.CLINIC_DAYS_AHEAD;
  if (!envVal) return DEFAULT_DAYS_AHEAD;
  const n = Number(envVal);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_DAYS_AHEAD;
  return Math.min(Math.floor(n), MAX_DAYS_AHEAD);
}

function generateUpcomingSlots(daysAhead?: number): number[] {
  const today = new Date();
  const startDateUTC = new Date(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
    0,
    0,
    0,
    0
  );
  const result: number[] = [];
  const totalDays = daysAhead ?? getDaysAheadFromEnv();
  for (let d = 0; d < totalDays; d++) {
    const date = startDateUTC.getTime() + d * 24 * 60 * 60 * 1000;
    // Determine weekday in clinic timezone, not UTC
    const local = new Date(date);
    const weekdayLocal = local.getDay();
    if (weekdayLocal === 0 || weekdayLocal === 6) continue;
    result.push(...generateDailySlots(date));
  }
  return result;
}

const SlotsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  date: z.string(),
  ahead: z.coerce.number().int().positive().max(MAX_DAYS_AHEAD).optional(),
});

const BookBodySchema = z.object({
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  dob: z.string().date(),
  email: z.string().email(),
  phone_number: z.string().min(5),
  time: z.number().int().nonnegative(), // milliseconds since epoch (UTC)
  timezone: z.string().optional(), // milliseconds since epoch (UTC)
});

const slots = async (req: Request, res: Response) => {
  try {
    const parsed = SlotsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid query params" });
    }
    const { from, to, date, ahead } = parsed.data;

    // If date provided, return times for that day only
    if (date) {
      const dayStart = Number(date);
      const dayEnd = Number(date) + 24 * 60 * 60 * 1000 - 1;
      const daySlots = generateDailySlots(dayStart);
      const existing = await db.booking.findMany({
        where: {
          time: {
            gte: BigInt(dayStart) as any,
            lte: BigInt(dayEnd) as any,
          } as any,
        } as any,
        select: { time: true },
      });
      const bookedSet = new Set(
        existing.map((b: any) => Number(b.time as unknown as bigint))
      );
      const available = daySlots.filter((d) => !bookedSet.has(d));
      return res.json({
        date,
        times: available.map((d) => d),
        slotMinutes: SLOT_MINUTES,
      });
    }

    // Else, return flat list in optional window
    const allSlots = generateUpcomingSlots(ahead);
    let windowed = allSlots;
    if (from) {
      const fromDt = new Date(from);
      windowed = windowed.filter((d) => d >= fromDt.getTime());
    }
    if (to) {
      const toDt = new Date(to);
      windowed = windowed.filter((d) => d <= toDt.getTime());
    }

    const minTime = windowed.length ? windowed[0] : new Date().getTime();
    const maxTime = windowed.length
      ? windowed[windowed.length - 1]
      : new Date().getTime();
    const existing = await db.booking.findMany({
      where: {
        time: {
          gte: BigInt(minTime) as any,
          lte: BigInt(maxTime) as any,
        } as any,
      } as any,
      select: { time: true },
    });
    const bookedSet = new Set(
      existing.map((b: any) => Number(b.time as unknown as bigint))
    );
    const available = windowed.filter((d) => !bookedSet.has(d));

    return res.json({
      slots: available.map((d) => d),
      slotMinutes: SLOT_MINUTES,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch slots" });
  }
};

const days = async (req: Request, res: Response) => {
  try {
    const aheadParam =
      typeof req.query.ahead === "string" ? Number(req.query.ahead) : undefined;
    const totalDays = Math.min(
      Math.max(
        1,
        Number.isFinite(aheadParam as number)
          ? Math.floor(aheadParam as number)
          : getDaysAheadFromEnv()
      ),
      MAX_DAYS_AHEAD
    );
    const today = new Date();
    const startDateUTC = new Date(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate(),
      0,
      0,
      0,
      0
    );
    const rangeStart = startDateUTC;
    const rangeEnd = new Date(
      startDateUTC.getTime() +
        (totalDays - 1) * 24 * 60 * 60 * 1000 +
        (24 * 60 * 60 * 1000 - 1)
    );

    const existing = await db.booking.findMany({
      where: {
        time: {
          gte: BigInt(rangeStart.getTime()) as any,
          lte: BigInt(rangeEnd.getTime()) as any,
        } as any,
      } as any,
      select: { time: true },
    });
    const bookedSet = new Set(
      existing.map((b: any) => Number(b.time as unknown as bigint))
    );

    const availableDays: number[] = [];
    for (let d = 0; d < totalDays; d++) {
      const date = new Date(startDateUTC.getTime() + d * 24 * 60 * 60 * 1000);
      // Skip weekends based on clinic timezone
      // const local = date;
      const weekdayLocal = date.getDay();
      if (weekdayLocal === 0 || weekdayLocal === 6) continue;
      const daySlots = generateDailySlots(date.getTime());
      const anyFree = daySlots.some((s) => !bookedSet.has(s));
      if (anyFree) {
        availableDays.push(date.getTime());
      }
    }
    return res.json({ days: availableDays, slotMinutes: SLOT_MINUTES });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch days" });
  }
};

const book = async (req: Request, res: Response) => {
  try {
    const parsed = BookBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request body" });
    }
    const { first_name, last_name, dob, email, phone_number, time, timezone } =
      parsed.data;

    const slotTimeMs = Number(time);
    const slotTimeDate = new Date(slotTimeMs);

    // Ensure requested time aligns to slot boundaries and is one of generated slots
    const isValidSlot = generateUpcomingSlots().some((d) => d === slotTimeMs);
    if (!isValidSlot) {
      return res
        .status(400)
        .json({ error: "Requested time is not a valid slot" });
    }

    // Try to book atomically; rely on DB unique constraint to avoid double booking
    const created = await db.booking.create({
      data: {
        first_name,
        last_name,
        dob: new Date(dob),
        email,
        phone_number,
        time: BigInt(slotTimeMs) as any,
      },
    });

    // Fire-and-forget email if SMTP configured
    const mail = createTransportFromEnv();
    if (mail) {
      const localTimeStr = formatInTimeZone(
        slotTimeDate,
        timezone || CLINIC_TIMEZONE,
        "EEE, MMM d yyyy 'at' HH:mm zzz"
      );
      const subject = `Appointment confirmed - ${localTimeStr}`;
      const text = `Hello ${first_name},\n\nYour appointment is confirmed for ${localTimeStr}.\n\nIf you need to reschedule, please contact the clinic.\n\nThank you.`;
      sendBookingConfirmation({
        transporter: mail.transporter,
        from: mail.from,
        to: email,
        subject,
        text,
      }).catch((e) => {
        console.log("here error", e);
      });
    }

    return res.status(201).json({ success: true, bookingId: created.id });
  } catch (err: any) {
    // Prisma unique violation error code P2002
    if (err?.code === "P2002") {
      return res.status(409).json({ error: "Slot already booked" });
    }
    return res.status(500).json({ error: "Failed to book appointment" });
  }
};

export default {
  slots,
  book,
  days,
};
