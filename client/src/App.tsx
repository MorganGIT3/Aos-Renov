import { useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlobalBackground } from "@/components/GlobalBackground";
import { ChantiersProvider } from "@/context/ChantiersContext";
import { AuthProvider } from "@/context/AuthContext";
import { MemberAuthProvider } from "@/context/MemberAuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { MemberProtectedRoute } from "@/components/MemberProtectedRoute";
import { FeatureGate } from "@/components/FeatureGate";
import { AnimatePresence, motion } from "framer-motion";
import Home from "@/pages/Home";
import AuthPage from "@/pages/AuthPage";
import LoginPage from "@/pages/LoginPage";
import LoadingRedirectPage from "@/pages/LoadingRedirectPage";
import InvitePage from "@/pages/InvitePage";
import TeamDashboard from "@/pages/TeamDashboard";
import TeamMemberLoginPage from "@/pages/TeamMemberLoginPage";
import TeamMemberDashboard from "@/pages/TeamMemberDashboard";
import Dashboard from "@/pages/Dashboard";
import QuotesPage from "@/pages/QuotesPage";
import AIVisualizationPage from "@/pages/AIVisualizationPage";
import ProspectsPage from "@/pages/ProspectsPage";
import ProjectsPage from "@/pages/ProjectsPage";
import PlanningPage from "@/pages/PlanningPage";
import EstimationPage from "@/pages/EstimationPage";
import ClientsPage from "@/pages/ClientsPage";
import CRMPipelinePage from "@/pages/CRMPipelinePage";
import TeamPage from "@/pages/TeamPage";
import PlusPage from "@/pages/PlusPage";
import NotFound from "@/pages/not-found";

const pageVariants = {
  initial: {
    opacity: 0,
    y: 20,
    scale: 0.98
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.4,
      ease: [0.22, 1, 0.36, 1]
    }
  },
  exit: {
    opacity: 0,
    y: -20,
    scale: 0.98,
    transition: {
      duration: 0.3,
      ease: [0.22, 1, 0.36, 1]
    }
  }
};

function Router() {
  const [location] = useLocation();

  const getComponent = () => {
    // Vérifier si c'est une route d'invitation
    if (location.startsWith('/invite/')) {
      return <InvitePage />;
    }

    switch (location) {
      case "/":
        return <Home />;
      case "/auth":
        return <AuthPage />;
      case "/login":
        return <LoginPage />;
      case "/loading":
        return <LoadingRedirectPage />;
      case "/team-dashboard":
        return <TeamDashboard />;
      case "/team-members-login":
        return <TeamMemberLoginPage />;
      case "/team-members-dash":
        return <MemberProtectedRoute><TeamMemberDashboard /></MemberProtectedRoute>;
      case "/dashboard":
        return <ProtectedRoute><FeatureGate feature="dashboard"><Dashboard /></FeatureGate></ProtectedRoute>;
      case "/dashboard/estimation":
        return <ProtectedRoute><FeatureGate feature="estimation"><EstimationPage /></FeatureGate></ProtectedRoute>;
      case "/dashboard/quotes":
        return <ProtectedRoute><FeatureGate feature="quotes"><QuotesPage /></FeatureGate></ProtectedRoute>;
      case "/dashboard/ai-visualization":
        return <ProtectedRoute><FeatureGate feature="ai-visualization"><AIVisualizationPage /></FeatureGate></ProtectedRoute>;
      case "/dashboard/prospects":
        return <ProtectedRoute><FeatureGate feature="prospects"><ProspectsPage /></FeatureGate></ProtectedRoute>;
      case "/dashboard/projects":
        return <ProtectedRoute><FeatureGate feature="projects"><ProjectsPage /></FeatureGate></ProtectedRoute>;
      case "/dashboard/clients":
        return <ProtectedRoute><FeatureGate feature="clients"><ClientsPage /></FeatureGate></ProtectedRoute>;
      case "/dashboard/planning":
        return <ProtectedRoute><FeatureGate feature="planning"><PlanningPage /></FeatureGate></ProtectedRoute>;
      case "/dashboard/crm":
        return <ProtectedRoute><FeatureGate feature="crm"><CRMPipelinePage /></FeatureGate></ProtectedRoute>;
      case "/dashboard/team":
        return <ProtectedRoute><FeatureGate feature="team"><TeamPage /></FeatureGate></ProtectedRoute>;
      case "/dashboard/plus":
        return <ProtectedRoute><PlusPage /></ProtectedRoute>;
      default:
        return <NotFound />;
    }
  };

  // Pages without sidebar (Home, Auth, Login, Loading, Invite) get full page animation
  const isFullPage = location === "/" || location === "/auth" || location === "/login" || location === "/loading" || location === "/team-members-login" || location.startsWith("/invite/");

  if (isFullPage) {
    return (
      <AnimatePresence mode="wait">
        <motion.div
          key={location}
          initial="initial"
          animate="animate"
          exit="exit"
          variants={pageVariants}
          className="w-full h-full"
        >
          {getComponent()}
        </motion.div>
      </AnimatePresence>
    );
  }

  // Pages with sidebar - animation handled in PageWrapper or Dashboard
  return <>{getComponent()}</>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemberAuthProvider>
          <ChantiersProvider>
            <TooltipProvider>
              <GlobalBackground />
              <Toaster />
              <Router />
            </TooltipProvider>
          </ChantiersProvider>
        </MemberAuthProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
