import { Masthead } from "@/app/masthead";
export default function Method() {
  return (
    <section className="workspace methodology">
      <Masthead kind="methodology">
        <p className="kicker">Research notes</p>
        <h1>Methodology</h1>
        <p className="lead">
          How BondTrail matches names, tests timing and reports uncertainty.
        </p>
      </Masthead>
      <div className="reading">
        <aside>
          <strong>On this page</strong>
          <a href="#topic-0">Which records appear?</a>
          <a href="#topic-1">How names are matched</a>
          <a href="#topic-2">Timing and comparison groups</a>
          <a href="#topic-3">Interpretation</a>
          <a href="/explore">Try timing signals ↗</a>
        </aside>
        <div className="prose">
          <h2 id="topic-0">Which records appear?</h2>
          <p>
            Profiles include purchasers and suppliers with a recognizable
            organization marker in their published name. Companies without such
            markers can be missing. Company matching uses awards from Himachal
            Pradesh. Other regions appear only in Procurement, where published
            Diaphanum listings are checked against their detail rows. Amounts
            without a currency are excluded from INR totals. Procurement also
            lists single-supplier awards with business suffixes such as
            Enterprises or Trading Company. These trade names do not establish
            corporate identity and are excluded from company matching and timing
            analysis.
          </p>
          <h2 id="topic-1">How names are matched</h2>
          <p>
            BondTrail expands common abbreviations and compares candidate names
            using token similarity, partial matching and Jaro–Winkler distance.
            Each pair in a merged group must clear the acceptance threshold. The
            similarity shown on an evidence row measures name resemblance. It is
            not a probability of shared identity.
          </p>
          <p>
            The 200-pair evaluation used Codex labels based on the displayed
            names. In the held-out set, 17 of 21 labeled matches were recovered,
            with zero false positives among 53 pairs. Independent verification
            against company registrations remains open.
          </p>
          <h2 id="topic-2">Timing and comparison groups</h2>
          <p>
            For each 90-, 180- or 365-day window, an award counts once even when
            purchase windows overlap. The test compares observed award value
            with 10,000 randomized purchase schedules in the company’s observed
            award period. The reported q-value adjusts for testing across
            eligible companies and windows.
          </p>
          <p>
            Eligibility requires two purchases, three awards, purchases within
            the observed award history, and five suppliers with no recorded
            purchase, a shared sector, size band and overlapping histories.
            Sector is inferred from company names. The effect is the difference
            in award-value shares between a donor and its peers. The 95%
            interval resamples the five peers and describes uncertainty in that
            comparison.
          </p>
          <h2 id="topic-3">Interpretation</h2>
          <p>
            A record appearing in both sources establishes an observed overlap.
            Procurement coverage, name ambiguity and limited histories constrain
            any inference about timing. Follow the original evidence before
            citing a company.
          </p>
        </div>
      </div>
    </section>
  );
}
