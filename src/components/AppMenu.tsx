import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Bot,
  Gift,
  History,
  LifeBuoy,
  LogOut,
  Menu,
  Radar,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const items = [
  { to: "/bot", label: "Auto trading bot", icon: Bot },
  { to: "/scanner", label: "AI market scanner", icon: Radar },
  { to: "/deposit", label: "Deposit", icon: ArrowDownToLine },
  { to: "/withdraw", label: "Withdraw", icon: ArrowUpFromLine },
  { to: "/history", label: "History", icon: History },
  { to: "/referrals", label: "Refer & Earn", icon: Gift },
  { to: "/settings", label: "Account settings", icon: Settings },
  { to: "/responsible-trading", label: "Responsible trading", icon: ShieldCheck },
  { to: "/help", label: "Help centre", icon: LifeBuoy },
] as const;

export function AppMenu({ email, name }: { email: string | null; name: string | null }) {
  const navigate = useNavigate();

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open menu">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[300px] border-border bg-sidebar p-0">
        <div className="flex items-center gap-3 border-b border-border px-5 py-6">
          <div className="flex size-11 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
            {(name ?? email ?? "T").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold">{name ?? "Trader"}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
        </div>

        <nav className="flex flex-col py-2">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex items-center gap-3 px-5 py-3 text-sm transition-colors hover:bg-sidebar-accent"
              activeProps={{ className: "text-primary" }}
            >
              <item.icon className="size-4 text-muted-foreground" />
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={signOut}
            className="flex items-center gap-3 px-5 py-3 text-left text-sm text-destructive transition-colors hover:bg-sidebar-accent"
          >
            <LogOut className="size-4" />
            Log out
          </button>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
