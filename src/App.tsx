import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { legacySection } from "@/lib/sections";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/contexts/AuthProvider";
import { useAuth } from "@/contexts/AuthContext";
import { lazy, Suspense } from "react";
import { SessionLoading } from "@/components/ProtectedRoute";
import InvitationRequired from "@/components/InvitationRequired";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";

// The dashboard pulls in recharts, lightweight-charts and react-markdown; split it
// out so signed-out visitors (landing, login) don't download it.
const Index = lazy(() => import("./pages/Index"));

const queryClient = new QueryClient();

/** `/`: dashboard for signed-in users, public landing page for everyone else. */
const Home = () => {
  const { isAuthenticated, isLoading, accessDenied, accessChecking } = useAuth();

  if (isLoading) return <SessionLoading />;
  if (!isAuthenticated) return <Landing />;
  if (accessDenied) return <InvitationRequired />;
  if (accessChecking) return <SessionLoading />;
  return (
    <Suspense fallback={<SessionLoading />}>
      <Index />
    </Suspense>
  );
};

function DashboardRedirect() {
  const { section = "overview" } = useParams();
  const id = legacySection(section);
  return id ? <Navigate replace to={"/?section=" + id} /> : <NotFound />;
}

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Login />} />
              <Route path="/dashboard/:section?" element={<DashboardRedirect />} />
              <Route path="/" element={<Home />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
