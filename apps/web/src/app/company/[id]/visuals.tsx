"use client";
import dynamic from "next/dynamic";
export const Graph = dynamic(() => import("./graph"), {
  ssr: false,
  loading: () => <p>Loading connections…</p>,
});
