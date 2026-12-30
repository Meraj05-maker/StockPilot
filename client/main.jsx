import React from "react";
import { createRoot } from "react-dom/client";
import { Access } from "./pages/Access.jsx";
import { Dashboard } from "./pages/Dashboard.jsx";
import "./style.css";

createRoot(document.getElementById("root")).render(
  sessionStorage.token ? <Dashboard /> : <Access />,
);
