"use client";

import { ReactNode, useEffect, useState } from "react";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { persistor, store } from "@/store/store";
import { setupApi } from "@/lib/setupApi";
import { checkToken } from "@/store/authSlice";
import { tokenStore } from "@/lib/tokenStore";
import { ToastHost } from "@/components/chrome";

export function Providers({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setupApi();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return (
    <Provider store={store}>
      <PersistGate
        persistor={persistor}
        onBeforeLift={() => {
          setReady(true);
          if (tokenStore.get()) {
            store.dispatch(checkToken());
          }
        }}
      >
        {ready ? children : <div className="min-h-dvh bg-black" />}
        <ToastHost />
      </PersistGate>
    </Provider>
  );
}
