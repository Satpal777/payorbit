import { brandId } from "./brand";
import { localMarks } from "./marks";
import { useState } from "react";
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
export function Logo({
  name,
  category,
  method = "",
}: {
  name: string;
  category: string;
  method?: string;
}) {
  const s = name.toLowerCase(),
    id = brandId(name, method);
  const [failed, setFailed] = useState<string>();
  const show = id && failed !== id;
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
    <span className={"logo " + (show ? "brand" : "")} aria-hidden>
      {show ? (
        <img
          key={id}
          onError={() => setFailed(id)}
          src={
            localMarks.get(id) ||
            (window as any).logos?.[id] ||
            "/logos/" + id + ".svg"
          }
          alt=""
        />
      ) : (
        <Icon />
      )}
    </span>
  );
}
