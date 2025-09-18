import { useSearchParams, Link } from "react-router-dom";

export default function ConfirmationPage() {
  const [params] = useSearchParams();
  const bookingId = params.get("bookingId");
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: 24 }}>
      <h1>Appointment confirmed</h1>
      <p>Your appointment has been booked successfully.</p>
      {bookingId && (
        <p>
          Confirmation ID: <strong>{bookingId}</strong>
        </p>
      )}
      <p>
        <Link to="/">Book another appointment</Link> or{" "}
        <Link to="/admin">view admin list</Link>.
      </p>
    </div>
  );
}
