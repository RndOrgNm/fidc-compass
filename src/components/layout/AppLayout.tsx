import { ReactNode, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useOrganization, useOrganizationList } from "@clerk/clerk-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { AlertsBell } from "@/components/layout/AlertsBell";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useChatPanelOpen } from "@/components/fundos/propostas/activeChat";
import { cn } from "@/lib/utils";

interface AppLayoutProps {
  children: ReactNode;
  title?: string;
  /** Optional content rendered in the header between the page title and the action buttons. */
  headerRight?: ReactNode;
}

const PAGE_TITLES: Record<string, string> = {
  "/": "Home",
  "/pipeline": "Pipeline de Investimentos",
  "/agent": "Agentes",
  "/graficos": "Gráficos",
  "/fundos": "Fundos",
};

function getPageTitle(pathname: string, override?: string): string {
  if (override) return override;
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  if (pathname.startsWith("/pipeline")) return "Pipeline de Investimentos";
  if (pathname.startsWith("/agent")) return "Agentes";
  if (pathname.startsWith("/graficos")) return "Gráficos";
  if (pathname.startsWith("/fundos")) return "Fundos";
  return "EMET Compass";
}

function OrgBootstrap() {
  const { isLoaded, setActive, userMemberships } = useOrganizationList({ userMemberships: true });
  const { organization } = useOrganization();

  useEffect(() => {
    if (!isLoaded || organization || !userMemberships?.data?.length) return;
    setActive({ organization: userMemberships.data[0].organization.id }).catch(console.error);
  }, [isLoaded, organization, setActive, userMemberships?.data]);
  return null;
}

export function AppLayout({ children, title, headerRight }: AppLayoutProps) {
  const location = useLocation();

  const pageTitle = getPageTitle(location.pathname, title);
  const chatOpen = useChatPanelOpen();

  useEffect(() => {
    document.title = `${pageTitle} · EMET Compass`;
  }, [pageTitle]);

  return (
    <SidebarProvider>
      <OrgBootstrap />
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        
        {/* With a proposal's chat open, a wide screen makes room for its panel (28rem, sm:max-w-md in
            ProposalChat) so the page is beside it, not under it; a narrow one keeps it on top. */}
        <div
          className={cn(
            "flex-1 flex flex-col min-w-0 transition-[padding] duration-300",
            chatOpen && "xl:pr-[28rem]",
          )}
          data-chat-open={chatOpen || undefined}
        >
          <header className="h-16 border-b bg-background flex items-center justify-between px-6 sticky top-0 z-10">
            <div className="flex items-center gap-4">
              <SidebarTrigger />
              <h2 className="text-xl font-semibold text-foreground">{pageTitle}</h2>
            </div>

            <div className="flex items-center gap-4">
              {headerRight}
              <div className="flex items-center gap-1">
                <ThemeToggle />
                <AlertsBell />
              </div>
            </div>
          </header>

          {/* overflow-x-clip hides the overflow like -hidden does, but is no scroll container: a sticky bar inside still sticks to the header */}
          <main className="flex-1 p-6 bg-muted/30 overflow-x-clip">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
