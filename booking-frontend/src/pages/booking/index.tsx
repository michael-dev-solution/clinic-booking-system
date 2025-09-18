import { useEffect, useMemo, useState } from "react";
import { getAvailableDays, getSlotsForDate } from "../../lib/api";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Typography,
  Container,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from "@mui/material";
import DateAndTimesStep from "./DateAndTimesStep";
import DetailsStep from "./DetailsStep";

import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

function useTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

type Step = "date" | "details";

export default function BookingPage() {
  const navigate = useNavigate();
  const tz = useTimeZone();
  const [selectedTz, setSelectedTz] = useState<string | undefined>(tz);
  const timezones = useMemo<string[]>(() => {
    try {
      const maybe = (Intl as any).supportedValuesOf;
      if (typeof maybe === "function") {
        return (maybe as (key: string) => string[])("timeZone");
      }
    } catch {}
    return [
      "UTC",
      "Europe/London",
      "Europe/Paris",
      "Europe/Berlin",
      "Europe/Rome",
      "Europe/Madrid",
      "Europe/Amsterdam",
      "Europe/Zurich",
      "Europe/Stockholm",
      "Europe/Oslo",
      "Europe/Copenhagen",
      "Europe/Lisbon",
      "America/New_York",
      "America/Chicago",
      "America/Denver",
      "America/Los_Angeles",
      "America/Toronto",
      "America/Vancouver",
      "America/Mexico_City",
      "America/Sao_Paulo",
      "America/Bogota",
      "America/Lima",
      "Asia/Dubai",
      "Asia/Karachi",
      "Asia/Kolkata",
      "Asia/Dhaka",
      "Asia/Bangkok",
      "Asia/Singapore",
      "Asia/Kuala_Lumpur",
      "Asia/Jakarta",
      "Asia/Hong_Kong",
      "Asia/Shanghai",
      "Asia/Taipei",
      "Asia/Seoul",
      "Asia/Tokyo",
      "Australia/Sydney",
      "Australia/Melbourne",
      "Australia/Perth",
      "Pacific/Auckland",
    ];
  }, []);

  function formatTzLabel(zone: string) {
    try {
      const now = new Date();
      const time = now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: zone,
      });
      return `${zone} — ${time}`;
    } catch {
      return zone;
    }
  }
  const [days, setDays] = useState<number[]>([]);
  const [slotMinutes, setSlotMinutes] = useState<number>(30);
  const [selectedDate, setSelectedDate] = useState<number | null>(null);
  const [times, setTimes] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("date");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingTimeIso, setPendingTimeIso] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    // request roughly 3 months of availability (approx 90 days)
    getAvailableDays(90)
      .then(({ days, slotMinutes }) => {
        if (!mounted) return;
        setDays(days);
        setSlotMinutes(slotMinutes);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedDate) return;
    setLoading(true);
    setError(null);
    getSlotsForDate(selectedDate)
      .then(({ times }) => setTimes(times))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [selectedDate]);

  function onSelectDate(date: number) {
    setSelectedDate(date);
    setSelectedTime(null);
    setStep("date");
  }

  function onSelectTime(timeIso: number) {
    setPendingTimeIso(timeIso);
    setConfirmOpen(true);
  }

  function confirmTime() {
    if (!pendingTimeIso) return;
    setSelectedTime(pendingTimeIso);
    setConfirmOpen(false);
    setStep("details");
  }

  return (
    <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center" }}>
      <Container maxWidth={false} disableGutters>
        <Paper
          elevation={3}
          sx={{
            p: 3,
            width: "100%",
            maxWidth: step === "details" ? 560 : 1000,
            mx: "auto",
          }}
        >
          <header style={{ marginBottom: 24 }}>
            <Typography variant="h4" component="h1" gutterBottom>
              Book an appointment
            </Typography>
            <Typography color="text.secondary">
              Select a date and time to schedule your visit.
            </Typography>
          </header>
          <div style={{ marginBottom: 16 }}>
            <FormControl size="small">
              <InputLabel id="tz-label">Timezone</InputLabel>
              <Select
                labelId="tz-label"
                label="Timezone"
                value={selectedTz || ""}
                onChange={(e) =>
                  setSelectedTz((e.target.value as string) || undefined)
                }
                style={{ minWidth: 320 }}
                MenuProps={{ PaperProps: { style: { maxHeight: 400 } } }}
              >
                <MenuItem value={tz || ""}>
                  {tz
                    ? `Local timezone (${formatTzLabel(tz)})`
                    : "Local timezone"}
                </MenuItem>
                {timezones
                  .filter((z) => !tz || z !== tz)
                  .map((z) => (
                    <MenuItem key={z} value={z}>
                      {formatTzLabel(z)}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>
          </div>

          {error && (
            <div
              style={{
                background: "#fee2e2",
                color: "#991b1b",
                padding: 12,
                borderRadius: 8,
                marginBottom: 16,
              }}
            >
              {error}
            </div>
          )}

          {step === "date" && (
            <DateAndTimesStep
              days={days}
              loading={loading}
              selectedTz={selectedTz || "UTC"}
              selectedDate={selectedDate}
              times={times}
              slotMinutes={slotMinutes}
              onSelectDate={onSelectDate}
              onSelectTime={onSelectTime}
            />
          )}

          {step === "details" && selectedDate && selectedTime && (
            <DetailsStep
              timeIso={selectedTime}
              selectedTz={selectedTz || ""}
              onBack={() => setStep("date")}
              onBooked={(id) => navigate(`/confirm?bookingId=${id}`)}
              onError={(msg) => setError(msg)}
            />
          )}

          <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
            <DialogTitle>Confirm time</DialogTitle>
            <DialogContent>
              <Typography>
                {pendingTimeIso
                  ? new Date(Number(pendingTimeIso)).toLocaleString([], {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })
                  : ""}
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
              <Button variant="contained" onClick={confirmTime}>
                Confirm
              </Button>
            </DialogActions>
          </Dialog>
        </Paper>
      </Container>
    </div>
  );
}
