import type { components } from "./api-schema";
type Schemas = components["schemas"];
export type Profile = Schemas["Profile"];
export type Signal = Schemas["RankedSignal"];
export type Entry = Schemas["Evidence"];
export type Edge = Schemas["Edge"];
export type Organization = Schemas["Organization"];
export interface List<T> {
  total: number;
  page: number;
  items: T[];
}
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
export const api = async <T>(path: string): Promise<T> => {
  const origin =
    typeof window === "undefined"
      ? process.env.BONDTRAIL_API || "http://127.0.0.1:8765"
      : "";
  const res = await fetch(origin + "/api/v1/" + path, { cache: "no-store" });
  if (!res.ok)
    throw new Error(
      "The research database could not serve this request (" +
        res.status +
        ").",
    );
  return res.json() as Promise<T>;
};
