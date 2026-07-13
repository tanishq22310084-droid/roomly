export const dynamic = "force-dynamic";

import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import ThemeToggle from "@/components/ThemeToggle";

export default async function Home() {
  const { userId } = await auth();

  return (
    <main className="page-col">
      <header className="nav-inner">
        <span className="brand">Roomly</span>
        <nav className="nav-links">
          <ThemeToggle />
          {userId ? (
            <Link href="/dashboard" className="btn btn-primary">
              Go to app
            </Link>
          ) : (
            <>
              <Link href="/sign-in" className="btn btn-ghost">
                Sign in
              </Link>
              <Link href="/sign-up" className="btn btn-primary">
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      {/* Hero */}
      <section className="hero">
        <p className="eyebrow">matched by fit, not just filters</p>
        <h1 className="title-xl">
          Find the room —<br /> and the flatmate — that actually fits
        </h1>
        <p className="lede">
          Roomly scores every listing against your budget and location before you even scroll, so
          you spend less time filtering and more time moving in.
        </p>
        <div className="hero-cta">
          <Link href="/sign-up" className="btn btn-primary btn-lg">
            Find a room
          </Link>
          <Link href="/sign-up" className="btn btn-outline btn-lg">
            List a room
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section className="section section--divided section--tinted">
        <div className="container">
          <p className="eyebrow center">how it works</p>
          <h2 className="title-lg center mb-8">Three steps, no endless scrolling</h2>
          <div className="grid-3">
            <Step
              number="01"
              title="Set your preferences"
              body="Tell us your budget, location, and move-in date once — or list a room if you're an owner."
            />
            <Step
              number="02"
              title="See your compatibility score"
              body="Every listing is scored against your preferences by AI, with a plain-language explanation of why it's a fit."
            />
            <Step
              number="03"
              title="Chat and move in"
              body="Express interest, get accepted, and chat in real time — no back-and-forth over email."
            />
          </div>
        </div>
      </section>

      {/* Feature highlights */}
      <section className="section">
        <div className="container">
          <div className="grid-3">
            <Feature
              title="AI compatibility scoring"
              body="Not just a location filter — a 0–100 score with reasoning, so you know why a listing fits before you reach out."
            />
            <Feature
              title="Real-time chat"
              body="Once interest is accepted, talk instantly. No waiting on email replies."
            />
            <Feature
              title="Built for both sides"
              body="Owners see ranked, high-intent tenants. Tenants see ranked, relevant rooms. Nobody wades through noise."
            />
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="section section--divided">
        <div className="container container-md center">
          <h2 className="title-lg mb-6">Ready to find your fit?</h2>
          <Link href="/sign-up" className="btn btn-primary btn-lg">
            Get started — it&apos;s free
          </Link>
        </div>
      </section>

      <footer className="footer">
        <p>Roomly — a demo project</p>
      </footer>
    </main>
  );
}

function Step({ number, title, body }) {
  return (
    <div>
      <div className="step-num">{number}</div>
      <h3 className="title-sm">{title}</h3>
      <p className="muted">{body}</p>
    </div>
  );
}

function Feature({ title, body }) {
  return (
    <div className="card">
      <h3 className="title-sm">{title}</h3>
      <p className="muted">{body}</p>
    </div>
  );
}
