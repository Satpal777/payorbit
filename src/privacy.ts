import { useEffect, useState } from "react";
export const idleMs = 15 * 60 * 1000;
const deviceKey = "/__payorbit_device";
const deviceCache = "payorbit-device-v2";
type Device = {
  owner: string;
  binding: string;
  details: boolean;
  until: number;
};
export async function device(): Promise<Device | undefined> {
  if (!("caches" in window)) return;
  const r = await (await caches.open(deviceCache)).match(deviceKey);
  return r?.json();
}
let activeOwner: string | null = null;
export async function rememberDevice(d: Device) {
  if (activeOwner !== d.owner) throw Error("Account changed");
  await (await caches.open(deviceCache)).put(deviceKey, Response.json(d));
}
export async function detachDevice() {
  if ("caches" in window) await caches.delete(deviceCache);
  const registration = await navigator.serviceWorker?.getRegistration();
  if (!registration) return;
  for (const n of (await registration.getNotifications?.()) ?? []) n.close();
  const sub = await registration.pushManager?.getSubscription();
  if (sub) await sub.unsubscribe();
}
export async function reconcile(owner: string | null) {
  activeOwner = owner;
  const saved = await device();
  if (activeOwner === owner && saved && saved.owner !== owner)
    await detachDevice();
}
export function useIdleLock(session: string | null | undefined) {
  const [allowed, allow] = useState("");
  const [blocked, block] = useState("");
  useEffect(() => {
    if (!session) {
      allow("");
      block("");
      return;
    }
    const key = "payorbit:activity:" + session;
    let timer = 0,
      last = 0,
      stopped = false;
    function check(active = false) {
      if (stopped) return;
      const now = Date.now();
      let stamp = 0;
      try {
        const saved = localStorage.getItem(key);
        stamp = saved === null ? now : Number(saved);
        if (
          !Number.isFinite(stamp) ||
          now - stamp >= idleMs ||
          stamp > now + 5000
        )
          throw Error();
        if (saved === null || (active && now - last >= 1000)) {
          stamp = now;
          localStorage.setItem(key, String(now));
          last = now;
        }
      } catch {
        stopped = true;
        block(session!);
        allow("");
        void navigator.serviceWorker
          ?.getRegistration()
          .then(async (reg) => {
            for (const n of (await reg?.getNotifications()) ?? []) n.close();
          })
          .catch(() => {});
        return;
      }
      allow(session!);
      clearTimeout(timer);
      timer = window.setTimeout(
        () => check(),
        Math.max(1, idleMs - (now - stamp)),
      );
    }
    const activity = (e: Event) => {
      if (e.isTrusted) check(true);
    };
    const resume = () => check();
    check();
    const events = ["pointerdown", "keydown", "wheel", "touchstart"];
    for (const e of events)
      window.addEventListener(e, activity, { passive: true, capture: true });
    for (const e of ["pageshow", "focus", "storage", "visibilitychange"])
      window.addEventListener(e, resume, true);
    return () => {
      stopped = true;
      clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, activity, true);
      for (const e of ["pageshow", "focus", "storage", "visibilitychange"])
        window.removeEventListener(e, resume, true);
    };
  }, [session]);
  return {
    ready: !!session && allowed === session,
    locked: !!session && blocked === session,
  };
}
