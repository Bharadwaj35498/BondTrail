import Navigation from "./navigation";
import type { Metadata } from "next";
import Link from "next/link";

import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource-variable/inter/wght.css";
import "./globals.css";
import "./workspace.css";
export const metadata: Metadata = {
  title: {
    default: "BondTrail · Public records workbench",
    template: "%s · BondTrail",
  },
  description:
    "Investigate electoral bonds and procurement awards with linked primary records.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header>
          <div className="wrap nav">
            <Link prefetch={false} href="/" className="brand">
              <span className="layer-mark" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>{" "}
              BondTrail
            </Link>
            <Navigation />
          </div>
        </header>
        <main className="wrap" id="main">
          {children}
        </main>
        <footer>
          <div className="wrap">
            <a href="#main">
              <strong>BondTrail ↑</strong>
            </a>
            <span>
              Patterns shown are statistical associations, not evidence of
              wrongdoing.
            </span>
            <Link prefetch={false} href="/about">
              About the project ↗
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
