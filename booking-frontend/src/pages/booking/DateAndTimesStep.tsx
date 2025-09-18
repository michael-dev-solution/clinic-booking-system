import { useMemo } from "react";
import { DateCalendar } from "@mui/x-date-pickers/DateCalendar";
import dayjs, { Dayjs } from "dayjs";
import { Button, Typography } from "@mui/material";
import { toZonedTime } from "date-fns-tz";

export default function DateAndTimesStep({
  days,
  loading,
  selectedDate,
  selectedTz,
  times,
  slotMinutes,
  onSelectDate,
  onSelectTime,
}: {
  days: number[];
  loading: boolean;
  selectedDate: number | null;
  selectedTz: string;
  times: string[];
  slotMinutes: number;
  onSelectDate: (d: number) => void;
  onSelectTime: (iso: number) => void;
}) {
  const allowed = useMemo(() => new Set(days), [days]);
  const handleChange = (value: Dayjs | null) => {
    if (!value) return;
    const key = value.toDate().getTime();
    if (allowed.has(key)) onSelectDate(key);
  };
  const timeDates = useMemo(() => times.map((t) => new Date(t)), [times]);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
      <div>
        <Typography variant="h6" component="h2">
          Select a date
        </Typography>
        {loading && <div>Loading days…</div>}
        {!loading && days.length === 0 && (
          <div>No available days in the next two weeks.</div>
        )}
        <div>
          <DateCalendar
            onChange={handleChange}
            value={selectedDate ? dayjs(selectedDate) : null}
            timezone={selectedTz}
            shouldDisableDate={(d) =>
              !allowed.has(d.toDate().getTime()) ||
              d.day() === 0 ||
              d.day() === 6
            }
            disableHighlightToday
            minDate={dayjs()}
            views={["day"]}
          />
        </div>
      </div>
      <div>
        <Typography variant="h6" component="h2" style={{ marginBottom: 8 }}>
          Available times
        </Typography>
        {!selectedDate && (
          <div style={{ color: "#6b7280" }}>
            Choose a date to see available times.
          </div>
        )}
        {selectedDate && loading && <div>Loading times…</div>}
        {selectedDate && !loading && timeDates.length === 0 && (
          <div>No times remaining for this day. Choose another date.</div>
        )}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
            gap: 10,
          }}
        >
          {timeDates.map((dt) => {
            const label = toZonedTime(dt, selectedTz).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });
            return (
              <Button
                key={dt.toISOString()}
                variant="outlined"
                onClick={() => onSelectTime(dt.getTime())}
              >
                {label}
              </Button>
            );
          })}
        </div>
        {!!selectedDate && (
          <div style={{ color: "#6b7280", marginTop: 8 }}>
            Duration: {slotMinutes} minutes
          </div>
        )}
      </div>
    </div>
  );
}
