import "./styles/globals.css";
import "./styles/legacy-compat.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import App from "./App";
import { DisplayPage } from "./features/display/DisplayPage";
import { GlancePage } from "./features/live/GlancePage";
import { HistorySync } from "./nav/history";
import { ThemeProvider } from "./components/theme/ThemeProvider";
import { TooltipProvider } from "./components/ui/tooltip";

const DevRoutes = import.meta.env.DEV ? React.lazy(() => import("./dev/DevRoutes")) : null;

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider>
      <TooltipProvider>
        <BrowserRouter>
          <Routes>
            {DevRoutes && (
              <Route
                path="/dev/*"
                element={
                  <React.Suspense fallback={null}>
                    <DevRoutes />
                  </React.Suspense>
                }
              />
            )}
            <Route
              path="/"
              element={
                <>
                  <App />
                  <HistorySync />
                </>
              }
            />
            <Route path="/display" element={<DisplayPage />} />
            <Route path="/glance" element={<GlancePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </React.StrictMode>
);
