"use client";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, X, ArrowUpRight } from "lucide-react";
const routes = [
  ["Investigations", "/investigations"],
  ["Procurement", "/procurement"],
  ["Companies", "/search"],
  ["Signals", "/explore"],
  ["Methodology", "/methodology"],
  ["Sources", "/data"],
];
export default function Navigation() {
  const path = usePathname();
  const reduced = useReducedMotion();
  const [preview, setPreview] = useState("");
  const active = path.startsWith("/company/") ? "/search" : path;
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  function show() {
    setQuery("");
    dialog.current?.showModal();
    dialog.current?.querySelector("input")?.focus();
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  return (
    <>
      <nav
        aria-label="Main navigation"
        onMouseLeave={() => setPreview("")}
        onBlur={() => setPreview("")}
      >
        {routes.map(([name, url]) => (
          <Link
            prefetch={false}
            key={url}
            href={url}
            aria-current={active === url ? "page" : undefined}
            onMouseEnter={() => setPreview(url)}
            onFocus={() => setPreview(url)}
          >
            {(preview || active) === url && (
              <motion.span
                aria-hidden="true"
                className="nav-trail"
                layoutId="nav-trail"
                transition={{ duration: reduced ? 0 : 0.24, ease: "easeOut" }}
              />
            )}
            {name}
          </Link>
        ))}
      </nav>
      <button
        className="quick"
        aria-label="Quick search"
        title="Quick search (Ctrl or ⌘ + K)"
        onClick={show}
      >
        <Search size={18} />
        <kbd>Ctrl K</kbd>
      </button>
      <dialog
        className="finder"
        ref={dialog}
        aria-label="Quick search"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <form action="/search">
            <Search size={20} />
            <input
              type="search"
              name="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a company or tool"
              aria-label="Company or tool"
            />
            <button
              type="button"
              aria-label="Close search"
              onClick={() => dialog.current?.close()}
            >
              <X size={20} />
            </button>
          </form>
          {query.trim() && (
            <a href={"/search?q=" + encodeURIComponent(query.trim())}>
              Search companies for “{query.trim()}” <ArrowUpRight />
            </a>
          )}
          {[...routes, ["About BondTrail", "/about"]]
            .filter(([label]) =>
              label.toLowerCase().includes(query.trim().toLowerCase()),
            )
            .map(([label, url]) => (
              <Link
                key={url}
                href={url}
                onClick={() => dialog.current?.close()}
              >
                {label}
                <ArrowUpRight />
              </Link>
            ))}
        </div>
      </dialog>
    </>
  );
}
