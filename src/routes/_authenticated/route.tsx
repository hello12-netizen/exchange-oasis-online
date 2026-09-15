import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { BarChart3, Bot, ChevronDown, History, Radar, Wallet } from "lucide-react";
import { AppMenu } from "@/components/AppMenu";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AccountModeProvider, useAccountMode } from "@/lib/account-mode";
import { useAuth } from "@/lib/useAuth";
import { formatMoney, useWallet } from "@/lib/useWallet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-8 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }

  return (
    <AccountModeProvider>
      <Shell email={user.email ?? null} name={(user.user_metadata?.["display_name"] as string | undefined) ?? null} />
    </AccountModeProvider>
  );
}

function Shell({ email, name }: { email: string | null; name: string | null }) {
  const { mode, setMode } = useAccountMode();
  const { data: wallet } = useWallet();
  const balance = mode === "real" ? wallet?.real_balance : wallet?.demo_balance;

  return (
    <div className="flex min-h-screen flex-col bg-background pb-16">
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-background/95 px-2 py-2 backdrop-blur">
        <AppMenu email={email} name={name} />

        <Link to="/trade" className="flex items-center gap-2 pr-1">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            T
          </span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-sm"
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[10px] font-bold",
                  mode === "real"
                    ? "bg-rise text-rise-foreground"
                    : "bg-muted-foreground/30 text-foreground",
                )}
              >
                {mode === "real" ? "R" : "D"}
              </span>
              <span className="tabular font-semibold">$ {formatMoney(balance)}</span>
              <ChevronDown className="size-4 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem onClick={() => setMode("demo")}>
              <span className="flex-1">Demo account</span>
              <span className="tabular text-muted-foreground">
                $ {formatMoney(wallet?.demo_balance)}
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setMode("real")}>
              <span className="flex-1">Real account</span>
              <span className="tabular text-muted-foreground">
                $ {formatMoney(wallet?.real_balance)}
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="ml-auto">
          <Button asChild size="sm">
            <Link to="/deposit">Deposit</Link>
          </Button>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-background/95 backdrop-blur">
        <NavItem to="/trade" icon={BarChart3} label="Trade" />
        <NavItem to="/bot" icon={Bot} label="Bot" />
        <NavItem to="/scanner" icon={Radar} label="Scanner" />
        <NavItem to="/history" icon={History} label="Positions" />
        <NavItem to="/withdraw" icon={Wallet} label="Cashier" />
      </nav>
    </div>
  );
}

function NavItem({
  to,
  icon: Icon,
  label,
}: {
  to: "/trade" | "/bot" | "/scanner" | "/history" | "/withdraw";
  icon: typeof BarChart3;
  label: string;
}) {
  return (
    <Link
      to={to}
      className="flex flex-col items-center gap-0.5 py-2.5 text-xs text-muted-foreground"
      activeProps={{ className: "text-primary" }}
    >
      <Icon className="size-5" />
      {label}
    </Link>
  );
}
