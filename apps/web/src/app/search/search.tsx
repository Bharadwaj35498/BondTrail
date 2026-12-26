"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { api, List, Organization } from "@/lib/data";
export default function Directory() {
  const params = useSearchParams();
  const initial = params.get("q") || "";
  const [query, setQuery] = useState(initial),
    [page, setPage] = useState(Math.max(1, Number(params.get("page")) || 1)),
    [data, setData] = useState<List<Organization> | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    const t = setTimeout(() => {
      const p = new URLSearchParams({ q: query, page: String(page) });
      history.replaceState(null, "", "?" + p);
      api<List<Organization>>(
        "companies?" +
          new URLSearchParams({ query, page: String(page), size: "20" }),
      )
        .then((r) => {
          if (active) setData(r);
        })
        .catch(() => {
          if (active)
            setError("Company search is unavailable. Check the local API.");
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query, page]);
  return (
    <>
      <div className="searchbar">
        <Search />
        <Input
          aria-label="Search companies"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Enter a company name"
        />
        {query && (
          <button
            onClick={() => {
              setQuery("");
              setPage(1);
            }}
          >
            Clear
          </button>
        )}
      </div>
      <p role="status">
        {error ||
          (data
            ? data.total.toLocaleString() + " matching companies"
            : "Searching…")}
      </p>
      {data && (
        <>
          <ul className="rows">
            {data.items.map((r) => (
              <li key={r.id} className="directory-row">
                <Link prefetch={false} href={"/company/" + r.id}>
                  <strong>{r.name}</strong>
                  <span>
                    {r.sector === "Unclassified" ? "Profile" : r.sector} ↗
                  </span>
                </Link>
                <Link
                  className="shortcut"
                  prefetch={false}
                  href={"/company/" + r.id + "?view=timeline"}
                >
                  Timeline →
                </Link>
              </li>
            ))}
          </ul>
          {!data.total && <p>Try a shorter name or another spelling.</p>}
          <div className="pager">
            <button
              disabled={page <= 1}
              onClick={() => {
                setPage(page - 1);
                document.querySelector(".searchbar")?.scrollIntoView();
              }}
            >
              Previous
            </button>
            <span>Page {page}</span>
            <button
              disabled={page * 20 >= data.total}
              onClick={() => {
                setPage(page + 1);
                document.querySelector(".searchbar")?.scrollIntoView();
              }}
            >
              Next
            </button>
          </div>
        </>
      )}
    </>
  );
}
