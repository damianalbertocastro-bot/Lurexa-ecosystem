import React, { createContext, useContext, useState } from "react";

export type MobileLocale = "en" | "es";

interface MobileLocaleContextValue {
  locale: MobileLocale;
  setLocale: (locale: MobileLocale) => void;
}

const MobileLocaleContext = createContext<MobileLocaleContextValue>({
  locale: "en",
  setLocale: () => {},
});

export function MobileLocaleProvider({ children }: { children?: React.ReactNode }) {
  const [locale, setLocale] = useState<MobileLocale>("en");

  return (
    <MobileLocaleContext.Provider value={{ locale, setLocale }}>
      {children}
    </MobileLocaleContext.Provider>
  );
}

export function useMobileLocale(): MobileLocaleContextValue {
  return useContext(MobileLocaleContext);
}
