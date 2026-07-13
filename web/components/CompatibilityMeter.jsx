"use client";

import { useState } from "react";

// Radial meter for the AI compatibility score. Colour communicates fit at a
// glance; the LLM's explanation is revealed on click (unless `static`).
export default function CompatibilityMeter({ score, explanation, source, static: isStatic = false }) {
  const [open, setOpen] = useState(false);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const color =
    score >= 75
      ? "rgb(var(--moss))"
      : score >= 45
      ? "rgb(var(--brass))"
      : "rgb(var(--clay))";
  const label = score >= 75 ? "Strong match" : score >= 45 ? "Fair match" : "Weak match";

  const Wrapper = isStatic ? "div" : "button";

  return (
    <div className="meter">
      <Wrapper
        onClick={
          isStatic
            ? undefined
            : (e) => {
                e.preventDefault();
                e.stopPropagation();
                setOpen((o) => !o);
              }
        }
        className="meter-btn"
        aria-expanded={isStatic ? undefined : open}
      >
        <svg width="80" height="80" viewBox="0 0 80 80" style={{ flexShrink: 0 }}>
          <circle cx="40" cy="40" r={radius} fill="none" stroke="rgb(var(--linen))" strokeWidth="8" />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform="rotate(-90 40 40)"
            style={{ transition: "stroke-dashoffset 0.6s ease" }}
          />
          <text x="40" y="37" textAnchor="middle" fontSize="20" fontWeight="600" fill="rgb(var(--ink))" fontFamily="Fraunces, serif">
            {score}
          </text>
          <text x="40" y="52" textAnchor="middle" fontSize="9" fill="rgb(var(--ink))" opacity="0.6">
            / 100
          </text>
        </svg>
        <div>
          <div className="meter-label" style={{ color }}>
            {label}
          </div>
          {!isStatic && (
            <div className="meter-hint">{open ? "hide reasoning" : "why this score?"}</div>
          )}
          {source === "fallback" && <div className="meter-note">estimated (AI unavailable)</div>}
        </div>
      </Wrapper>

      {!isStatic && open && <p className="meter-explain">{explanation}</p>}
    </div>
  );
}
