import { useEffect, useState } from "react";
import { listAppointments } from "../lib/api";
import { Link } from "react-router-dom";

type Appointment = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  dob: string;
  time: string;
};

export default function AdminPage() {
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    listAppointments()
      .then(({ appointments }) => setItems(appointments))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ maxWidth: 1024, margin: "0 auto", padding: 24 }}>
      <h1>Admin: Appointments</h1>
      <p>
        <Link to="/">← Back to booking</Link>
      </p>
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
      {loading && <div>Loading…</div>}
      {!loading && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={th}>ID</th>
                <th style={th}>Name</th>
                <th style={th}>Email</th>
                <th style={th}>Phone</th>
                <th style={th}>DOB</th>
                <th style={th}>Time</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id}>
                  <td style={td}>{a.id}</td>
                  <td style={td}>
                    {a.first_name} {a.last_name}
                  </td>
                  <td style={td}>{a.email}</td>
                  <td style={td}>{a.phone_number}</td>
                  <td style={td}>{new Date(a.dob).toLocaleDateString()}</td>
                  <td style={td}>{new Date(a.time).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const th: React.CSSProperties = {
  textAlign: "left",
  borderBottom: "1px solid #e5e7eb",
  padding: "8px 10px",
};
const td: React.CSSProperties = {
  borderBottom: "1px solid #f3f4f6",
  padding: "8px 10px",
};
