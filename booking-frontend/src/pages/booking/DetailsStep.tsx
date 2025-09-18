import { useState } from "react";
import { bookAppointment, type BookingRequest } from "../../lib/api";
import { Button, TextField, Typography } from "@mui/material";
import { toZonedTime } from "date-fns-tz";

export default function DetailsStep({
  timeIso,
  selectedTz,
  onBack,
  onBooked,
  onError,
}: {
  timeIso: number;
  selectedTz: string;
  onBack: () => void;
  onBooked: (id: number) => void;
  onError: (m: string) => void;
}) {
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    dob: "",
    email: "",
    phone_number: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const dt = new Date(timeIso);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: BookingRequest = {
        ...form,
        time: new Date(timeIso).getTime(),
        timezone: selectedTz,
      };
      const res = await bookAppointment(payload);
      onBooked(res.bookingId);
    } catch (e: any) {
      onError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Button onClick={onBack} variant="text" style={{ width: "fit-content" }}>
        ← Back
      </Button>
      <Typography variant="h6" component="h2" style={{ margin: 0 }}>
        Enter your details
      </Typography>
      <div style={{ color: "#6b7280" }}>
        Selected: {dt.toLocaleDateString()}{" "}
        {toZonedTime(dt, selectedTz).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })}
      </div>
      <form
        onSubmit={onSubmit}
        style={{ display: "grid", gap: 12, maxWidth: 520 }}
      >
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
        >
          <TextField
            required
            label="First name"
            value={form.first_name}
            onChange={(e) => setForm({ ...form, first_name: e.target.value })}
          />
          <TextField
            required
            label="Last name"
            value={form.last_name}
            onChange={(e) => setForm({ ...form, last_name: e.target.value })}
          />
        </div>
        <div>
          <Typography variant="caption" display="block" color="text.secondary">
            Date of birth
          </Typography>
          <TextField
            required
            type="date"
            value={form.dob}
            onChange={(e) => setForm({ ...form, dob: e.target.value })}
          />
        </div>
        <div>
          <TextField
            required
            type="email"
            label="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div>
          <TextField
            required
            label="Phone number"
            value={form.phone_number}
            onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
          />
        </div>
        <Button type="submit" disabled={submitting} variant="contained">
          {submitting ? "Booking…" : "Book appointment"}
        </Button>
      </form>
    </div>
  );
}
