export type PatientDetails = {
  first_name: string;
  last_name: string;
  dob: string; // YYYY-MM-DD
  email: string;
  phone_number: string;
};

export type BookingRequest = PatientDetails & {
  time: number; // milliseconds since epoch
  timezone: string;
};

type DaysResponse = { days: number[]; slotMinutes: number };
type SlotsByDateResponse = {
  date: string;
  times: string[];
  slotMinutes: number;
};
type BookResponse = { success: true; bookingId: number };
type ErrorResponse = { error: string };
type AppointmentsResponse = { appointments: Array<any> };

const DEFAULT_BASE = "http://localhost:5000/api";
const API_BASE: string =
  (import.meta as any)?.env?.VITE_API_BASE || DEFAULT_BASE;

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(
      (data as ErrorResponse)?.error || `Request failed: ${res.status}`
    );
  }
  return data as T;
}

export function getAvailableDays(ahead?: number) {
  const params = new URLSearchParams();
  if (ahead) params.set("ahead", String(ahead));
  const qs = params.toString();
  return http<DaysResponse>(`/patient/days${qs ? `?${qs}` : ""}`);
}

export function getSlotsForDate(date: number) {
  const params = new URLSearchParams({ date: date.toString() });
  return http<SlotsByDateResponse>(`/patient/slots?${params.toString()}`);
}

export function bookAppointment(payload: BookingRequest) {
  return http<BookResponse>(`/patient/book`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listAppointments() {
  return http<AppointmentsResponse>(`/admin/appointments`);
}
