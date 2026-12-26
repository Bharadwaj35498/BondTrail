import { Masthead } from "@/app/masthead";
import Link from "next/link";
export default function Missing() {
  return (
    <section className="workspace missing">
      <Masthead kind="missing">
        <h1>Record unavailable</h1>
      </Masthead>
      <Link prefetch={false} href="/search">
        Return to company search
      </Link>
    </section>
  );
}
