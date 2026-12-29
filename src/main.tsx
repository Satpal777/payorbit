import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import App from "./App";
import { sample } from "./sample";
import type { Book } from "./engine";
import "./style.css";
function Gate({ message }: { message: string }) {
  return (
    <div className="gate">
      <img src="/192.png" alt="" />
      <b>PayOrbit</b>
      <p role="status">{message}</p>
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
const demo = import.meta.env.MODE === "demo" || import.meta.env.DEV;
if (demo) root.render(<App initial={sample()} />);
else if (!import.meta.env.VITE_CLERK_PUBLISHABLE_KEY)
  root.render(<p>PayOrbit is locked. Configure Clerk before use.</p>);
else {
  import("@clerk/react").then(
    ({ ClerkProvider, SignIn, useAuth, UserButton }) => {
      function Secure() {
        const { isLoaded, isSignedIn, getToken, userId } = useAuth();
        const [data, set] = useState<{
            book: Book;
            rev: number;
            owner: string;
          } | null>(null),
          [error, fail] = useState(false);
        async function api(path: string, body?: unknown) {
          const token = await getToken();
          if (!token) throw Error("Sign in again");
          const r = await fetch("/api/" + path, {
            method: body ? "POST" : "GET",
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body: body ? JSON.stringify(body) : undefined,
            cache: "no-store",
          });
          if (!r.ok)
            throw Error(
              r.status === 409
                ? "Changed on another device. Reload before editing."
                : "Access or save failed. Check your connection.",
            );
          return r.json();
        }
        useEffect(() => {
          set(null);
          if (userId)
            api("book")
              .then((d: any) => set({ ...d, owner: userId }))
              .catch(() => fail(true));
        }, [userId]);
        if (!isLoaded) return <Gate message="Loading sign-in…" />;
        if (!isSignedIn)
          return (
            <div className="signin">
              <strong>
                <img src="/192.png" alt="" />
                PayOrbit
              </strong>
              <SignIn
                appearance={{
                  variables: {
                    colorPrimary: "#5944df",
                    borderRadius: "0.7rem",
                    fontFamily: "Inter, system-ui, sans-serif",
                  },
                }}
              />
            </div>
          );
        if ((!data || data.owner !== userId) && !error)
          return <Gate message="Opening your calendar…" />;
        if (!data || data.owner !== userId)
          return (
            <div className="gate">
              <img src="/192.png" alt="" />
              <b>PayOrbit is locked</b>
              <p>Check your account and connection, then try again.</p>
              <div className="flex">
                <button className="outline" onClick={() => location.reload()}>
                  Try again
                </button>
                <UserButton />
              </div>
            </div>
          );
        return (
          <App
            key={userId}
            initial={data.book}
            account={<UserButton />}
            api={api}
            revision={data.rev}
          />
        );
      }
      root.render(
        <ClerkProvider
          publishableKey={import.meta.env.VITE_CLERK_PUBLISHABLE_KEY}
        >
          <Secure />
        </ClerkProvider>,
      );
    },
  );
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
}
