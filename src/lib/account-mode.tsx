import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type AccountMode = "demo" | "real";

type Ctx = { mode: AccountMode; setMode: (m: AccountMode) => void };

const AccountModeContext = createContext<Ctx>({ mode: "demo", setMode: () => {} });

export function AccountModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<AccountMode>("demo");

  useEffect(() => {
    const stored = window.localStorage.getItem("tt-account-mode");
    if (stored === "real" || stored === "demo") setMode(stored);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      mode,
      setMode: (m) => {
        setMode(m);
        window.localStorage.setItem("tt-account-mode", m);
      },
    }),
    [mode],
  );

  return <AccountModeContext.Provider value={value}>{children}</AccountModeContext.Provider>;
}

export function useAccountMode() {
  return useContext(AccountModeContext);
}
