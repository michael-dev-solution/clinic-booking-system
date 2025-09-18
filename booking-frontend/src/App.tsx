import { createBrowserRouter, RouterProvider } from "react-router-dom";
import "./App.css";

import { AdminPage, BookingPage, ConfirmationPage } from "./pages";

const router = createBrowserRouter([
  { path: "/", element: <BookingPage /> },
  { path: "/confirm", element: <ConfirmationPage /> },
  { path: "/admin", element: <AdminPage /> },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
