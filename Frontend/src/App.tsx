import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import { PageLoader } from "./components/PageState";

// The landing page ships in the main bundle; everything else loads on demand
// so a phone joining a session only downloads what it needs.
import Landing from "./pages/Landing";
const JoinSession = lazy(() => import("./pages/JoinSession"));
const Auth = lazy(() => import("./pages/Auth"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const CreateSession = lazy(() => import("./pages/CreateSession"));
const About = lazy(() => import("./pages/About"));
const NotFound = lazy(() => import("./pages/NotFound"));
const SpeakerDashboard = lazy(() => import("./pages/SpeakerDashboard"));
const AudienceVoting = lazy(() => import("./pages/AudienceVoting"));
const SessionReport = lazy(() => import("./pages/SessionReport"));

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: JSX.Element }) => {
  const { authState } = useAuth();

  if (authState.status === "loading") {
    return <PageLoader />;
  }

  return authState.status === "authenticated" ? (
    children
  ) : (
    <Navigate to="/auth/login" replace />
  );
};

const PublicRoute = ({ children }: { children: JSX.Element }) => {
  const { authState } = useAuth();

  if (authState.status === "loading") {
    return <PageLoader />;
  }

  return authState.status === "authenticated" ? (
    <Navigate to="/dashboard" replace />
  ) : (
    children
  );
};

// Start every page at the top (the FAQ route scrolls to its own section).
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname !== "/faq") window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const AppContent = () => {
  return (
    <>
      <ScrollToTop />
      <Navbar />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/join" element={<JoinSession />} />
          <Route path="/about" element={<About />} />
          <Route path="/faq" element={<About />} />

          <Route path="/auth/login" element={<PublicRoute><Auth /></PublicRoute>} />
          <Route path="/auth/signup" element={<PublicRoute><Auth /></PublicRoute>} />

          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/create-session" element={<ProtectedRoute><CreateSession /></ProtectedRoute>} />
          <Route path="/session/:sessionCode/dashboard" element={<ProtectedRoute><SpeakerDashboard /></ProtectedRoute>} />
          <Route path="/session/:sessionCode/report" element={<ProtectedRoute><SessionReport /></ProtectedRoute>} />
          <Route path="/session/:sessionCode/voting" element={<AudienceVoting />} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider defaultTheme="light" storageKey="micdrop-ui-theme">
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <AppContent />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
