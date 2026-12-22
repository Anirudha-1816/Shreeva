import { useEffect, useRef } from "react";
import "./splash.css";

export default function Splash({ onDone }) {
  const done = useRef(onDone);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => done.current(), reduced ? 600 : 3400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="splash" role="status" aria-label="Loading Shreeva">
      <div aria-hidden="true">
        <div className="s-layer s-dawn" />
        {Array.from({ length: 18 }, (_, i) => (
          <span key={i} className="s-star" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 23) % 45}%` }} />
        ))}
        <div className="s-rays" />
        <div className="s-sun" />
        <div className="s-ripple" />
        <div className="s-hill s-back" />
        <div className="s-hill s-front" />
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="s-ember" style={{ left: `${8 + ((i * 29) % 84)}%`, animationDelay: `${0.8 + i * 0.15}s` }} />
        ))}
        <div className="s-brand">
          <svg viewBox="0 0 64 64" width="84" height="84" className="s-logo">
            <path d="M32 8 54 54 32 42 10 54Z" pathLength="1" />
          </svg>
          <p className="s-name">
            {[..."Shreeva"].map((letter, i) => (
              <span key={i} style={{ animationDelay: `${1.6 + i * 0.08}s` }}>{letter}</span>
            ))}
          </p>
          <div className="s-xp"><i /></div>
        </div>
      </div>
    </div>
  );
}
