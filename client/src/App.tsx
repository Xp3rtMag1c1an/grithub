import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { PerplexityAttribution } from "@/components/PerplexityAttribution";
import AuthPage from "@/pages/auth";
import Dashboard from "@/pages/dashboard";
import RepoList from "@/pages/repo-list";
import RepoDetail from "@/pages/repo-detail";
import Explore from "@/pages/explore";
import Starred from "@/pages/starred";
import Profile from "@/pages/profile";
import NotFound from "@/pages/not-found";

function AuthenticatedLayout() {
  return (
    <SidebarProvider style={{ "--sidebar-width": "15rem", "--sidebar-width-icon": "3rem" } as React.CSSProperties}>
      <AppSidebar />
      <main className="flex-1 p-6 overflow-auto">
        <Switch>
          <Route path="/" component={Dashboard} />
          <Route path="/repos" component={RepoList} />
          <Route path="/repos/:id" component={RepoDetail} />
          <Route path="/explore" component={Explore} />
          <Route path="/starred" component={Starred} />
          <Route path="/profile" component={Profile} />
          <Route component={NotFound} />
        </Switch>
        <PerplexityAttribution />
      </main>
    </SidebarProvider>
  );
}

function AppRouter() {
  const { user } = useAuth();

  if (!user) {
    return <AuthPage />;
  }

  return <AuthenticatedLayout />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Toaster />
          <Router hook={useHashLocation}>
            <AppRouter />
          </Router>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
