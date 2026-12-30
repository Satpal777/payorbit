import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { Invite } from "./Invite";
import App from "./App";
import { DraftRequestError } from "./QuickEntry";
import { sample } from "./sample";
import type { Book } from "./engine";
import "./style.css";
const root = createRoot(document.getElementById("root")!);
const demo = import.meta.env.MODE === "demo" || import.meta.env.DEV;
if (demo) root.render(<App initial={sample()} />);
else if (!import.meta.env.VITE_CLERK_PUBLISHABLE_KEY)
  root.render(<p>PayOrbit is locked. Configure Clerk before use.</p>);
else {
  import("@clerk/react").then(
    ({ ClerkProvider, SignIn, SignUp, useWaitlist, useAuth, UserButton }) => {
      function RequestAccess() {
        const { waitlist } = useWaitlist();
        return (
          <Invite
            join={async (emailAddress) => {
              const { error } = await waitlist.join({ emailAddress });
              return !error;
            }}
          />
        );
      }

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
          if (!token && (path === "drafts" || path === "assist"))
            throw new DraftRequestError(401);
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
          if (!r.ok && (path === "drafts" || path === "assist"))
            throw new DraftRequestError(
              r.status,
              r.headers.get("X-Draft-Issue"),
            );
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
          fail(false);
          if (userId)
            api("book")
              .then((d: any) => set({ ...d, owner: userId }))
              .catch(() => fail(true));
        }, [userId]);
        if (!isLoaded) return null;
        if (!isSignedIn) {
          const path = location.pathname.replace(/\/+$/, "");
          if (
            path === "/sign-in" &&
            !new URLSearchParams(location.search).has("__clerk_ticket")
          )
            return (
              <center>
                <SignIn routing="hash" forceRedirectUrl="/" />
              </center>
            );
          if (new URLSearchParams(location.search).has("__clerk_ticket"))
            return (
              <center>
                <SignUp routing="hash" forceRedirectUrl="/" />
              </center>
            );
          return <RequestAccess />;
        }
        if (!data || data.owner !== userId)
          return (
            <center>
              {error
                ? "Access unavailable. Use the email that received your invitation, then reload."
                : "Opening PayOrbit…"}{" "}
              <UserButton />
            </center>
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
import "./makeover.css";
