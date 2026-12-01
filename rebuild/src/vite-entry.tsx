import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import App from "./main";
import "./style.css";

const Admin = lazy(() => import("./admin"));
createRoot(document.getElementById("root")!).render(
  location.pathname === "/admin"
    ? <Suspense fallback={<p>Ачаалж байна…</p>}><Admin/></Suspense>
    : <App/>
);
