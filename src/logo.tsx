import brands from "./brands.json";
import {
  Fuel,
  Car,
  TrainFront,
  ShoppingCart,
  Gift,
  Pill,
  Scissors,
  Utensils,
  ParkingCircle,
  Radio,
  Tv,
  Wallet,
  Landmark,
  ChartNoAxesCombined,
  House,
  ShoppingBag,
  Smartphone,
  Monitor,
  Ticket,
  Heart,
  PiggyBank,
} from "lucide-react";
const library = new Set(brands);
const aliases: Record<string, string> = {
  chatgpt: "openai",
  yt: "youtube",
  hdfc: "hdfcbank",
  icici: "icicibank",
  gpay: "googlepay",
  jiofiber: "jio",
  applecombill: "apple",
  googleone: "google",
  sbi: "statebankofindia",
};
export function Logo({ name, category }: { name: string; category: string }) {
  const s = name.toLowerCase(),
    words = s.split(/[^a-z0-9]+/).filter(Boolean);
  const candidates = [words.join(""), words.slice(0, 2).join(""), ...words];
  const id = candidates.map((x) => aliases[x] || x).find((x) => library.has(x));
  const Icon = /petrol|fuel|diesel/.test(s)
    ? Fuel
    : /cab|taxi/.test(s)
      ? Car
      : /metro|train/.test(s)
        ? TrainFront
        : /toll|fastag/.test(s)
          ? Ticket
          : /parking/.test(s)
            ? ParkingCircle
            : /grocer/.test(s)
              ? ShoppingCart
              : /gift/.test(s)
                ? Gift
                : /medicin/.test(s)
                  ? Pill
                  : /salon|haircut/.test(s)
                    ? Scissors
                    : /recharge/.test(s)
                      ? Smartphone
                      : /dth/.test(s)
                        ? Tv
                        : /sip|fund/.test(s)
                          ? PiggyBank
                          : (
                              {
                                Travel: Car,
                                EMI: House,
                                Food: Utensils,
                                Entertainment: Tv,
                                Technology: Monitor,
                                Personal: Landmark,
                                Utilities: Radio,
                                Investment: ChartNoAxesCombined,
                                Shopping: ShoppingBag,
                                Health: Heart,
                              } as Record<string, typeof Car>
                            )[category] || Wallet;
  return (
    <span className={"logo " + (id ? "brand" : "")} aria-hidden>
      {id ? (
        <img
          src={(window as any).logos?.[id] || "/logos/" + id + ".svg"}
          alt=""
        />
      ) : (
        <Icon />
      )}
    </span>
  );
}
