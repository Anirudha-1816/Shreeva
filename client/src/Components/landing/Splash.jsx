import { useEffect, useRef } from "react";
import "./splash.css";

export default function Splash({ onDone }) {
  const done = useRef(onDone);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => done.current(), reduced ? 3000 : 6400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="splash" role="status" aria-label="Loading Shreeva">
      <div className="s-halo" aria-hidden="true" />
      <div className="s-scene" aria-hidden="true">
        <div className="s-visual">
          <div className="s-object s-dumbbell">
            <svg viewBox="0 0 180 120" role="presentation">
              <defs>
                <linearGradient id="weight" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0" stopColor="#ffc857" />
                  <stop offset=".48" stopColor="#ff9a54" />
                  <stop offset="1" stopColor="#d64e61" />
                </linearGradient>
                <linearGradient id="bar" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#fff4d2" />
                  <stop offset=".5" stopColor="#ffc857" />
                  <stop offset="1" stopColor="#b95e72" />
                </linearGradient>
              </defs>
              <rect x="43" y="52" width="94" height="16" rx="8" fill="url(#bar)" />
              <rect x="37" y="40" width="12" height="40" rx="5" fill="#ffe1a0" />
              <rect x="131" y="40" width="12" height="40" rx="5" fill="#ffe1a0" />
              <path d="M29 29h14v62H29c-9 0-16-7-16-16V45c0-9 7-16 16-16Z" fill="url(#weight)" />
              <path d="M151 29h-14v62h14c9 0 16-7 16-16V45c0-9-7-16-16-16Z" fill="url(#weight)" />
              <path d="M27 36v48M153 36v48" stroke="#fff4d2" strokeOpacity=".56" strokeWidth="3" strokeLinecap="round" />
              <path d="M54 57h72" stroke="#fff7ee" strokeOpacity=".42" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>

          <div className="s-object s-note">
            <svg viewBox="0 0 160 190" role="presentation">
              <defs>
                <linearGradient id="paper" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0" stopColor="#fffaf0" />
                  <stop offset="1" stopColor="#f5dfc2" />
                </linearGradient>
                <linearGradient id="note-accent" x1="0" x2="1">
                  <stop offset="0" stopColor="#ffc857" />
                  <stop offset="1" stopColor="#ff8652" />
                </linearGradient>
              </defs>
              <rect x="24" y="16" width="116" height="158" rx="16" fill="#0b0615" fillOpacity=".32" transform="rotate(5 82 95)" />
              <rect x="17" y="10" width="116" height="158" rx="16" fill="url(#paper)" />
              <rect x="17" y="10" width="116" height="36" rx="16" fill="url(#note-accent)" />
              <path d="M17 30v16h116V30" fill="url(#note-accent)" />
              <circle cx="35" cy="27" r="3" fill="#fff7ee" fillOpacity=".85" />
              <circle cx="49" cy="27" r="3" fill="#fff7ee" fillOpacity=".55" />
              <path d="M36 67h66M36 77h48" stroke="#583252" strokeOpacity=".38" strokeWidth="4" strokeLinecap="round" />
              <rect x="33" y="94" width="17" height="17" rx="5" fill="#e9b75e" />
              <path d="m37 102 4 4 7-8" fill="none" stroke="#fffaf0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M59 102h45" stroke="#583252" strokeOpacity=".48" strokeWidth="4" strokeLinecap="round" />
              <rect x="33" y="122" width="17" height="17" rx="5" fill="#e9b75e" />
              <path d="m37 130 4 4 7-8" fill="none" stroke="#fffaf0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M59 130h34" stroke="#583252" strokeOpacity=".48" strokeWidth="4" strokeLinecap="round" />
              <path d="M98 154h20" stroke="#ff8652" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>

          <div className="s-center-mark">
            <svg viewBox="0 0 64 64">
              <path d="M20 38a12 12 0 0 1 24 0" pathLength="1" />
              <path d="M14 42h36M21 49h22" pathLength="1" />
            </svg>
          </div>
        </div>

        <p className="s-wordmark">Shreeva</p>
        <p className="s-tagline">Every sunrise is a new level.</p>
        <div className="s-progress"><i /></div>
      </div>
    </div>
  );
}
