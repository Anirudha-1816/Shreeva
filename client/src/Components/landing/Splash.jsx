export default function Splash() {
  return (
    <div className="splash" role="status" aria-label="Loading Shreeva">
      <div className="s-halo" aria-hidden="true" />
      <p className="s-tagline" aria-hidden="true">Build better habits. Become your best.</p>
      <p className="s-wordmark" aria-hidden="true">Shreeva</p>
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

          <div className="s-object s-coin">
            <svg viewBox="0 0 72 72" role="presentation">
              <defs>
                <linearGradient id="splash-coin" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0" stopColor="#fff0a8" />
                  <stop offset=".52" stopColor="#ffc857" />
                  <stop offset="1" stopColor="#ec8750" />
                </linearGradient>
              </defs>
              <circle cx="36" cy="36" r="31" fill="#080510" fillOpacity=".28" />
              <circle cx="33" cy="32" r="27" fill="url(#splash-coin)" />
              <circle cx="33" cy="32" r="21" fill="none" stroke="#fff4d2" strokeOpacity=".6" strokeWidth="2" />
              <path d="M40 23c-2-2-4-3-7-3-4 0-7 2-7 5 0 8 15 3 15 11 0 3-3 6-8 6-3 0-6-1-8-4m8-22v24" fill="none" stroke="#7f493b" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>

          <div className="s-object s-trophy">
            <svg viewBox="0 0 80 80" role="presentation">
              <path d="M25 14h30v21a15 15 0 0 1-30 0V14Z" fill="#ffc857" />
              <path d="M25 23H13v7a13 13 0 0 0 14 13m28-20h12v7a13 13 0 0 1-14 13" fill="none" stroke="#ff9a54" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M40 21 43 28l7 1-5 5 1 7-6-3.5L34 41l1-7-5-5 7-1 3-7Z" fill="#fff4d2" />
              <path d="M40 50v9m-12 7h24l-3-7H31l-3 7Z" fill="#e58a52" />
            </svg>
          </div>

          <div className="s-object s-sprout">
            <svg viewBox="0 0 80 80" role="presentation">
              <path d="M39 66V40" fill="none" stroke="#c7de9a" strokeWidth="5" strokeLinecap="round" />
              <path d="M39 46C17 46 12 31 16 17c15-1 29 6 29 22" fill="#9ecb83" />
              <path d="M39 40c0-18 12-29 29-29 3 17-5 30-26 34" fill="#d6e99a" />
              <path d="m22 24 14 15m24-18L42 39" fill="none" stroke="#fff7ee" strokeOpacity=".72" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M27 67h25" fill="none" stroke="#ffc857" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>

          <div className="s-object s-water">
            <svg viewBox="0 0 80 96" role="presentation">
              <defs>
                <linearGradient id="splash-water" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0" stopColor="#9ce7ed" />
                  <stop offset="1" stopColor="#568ee0" />
                </linearGradient>
              </defs>
              <path d="M40 8C32 23 17 38 17 55a23 23 0 0 0 46 0C63 38 48 23 40 8Z" fill="#080510" fillOpacity=".26" transform="translate(2 4)" />
              <path d="M40 7C32 22 17 37 17 54a23 23 0 0 0 46 0C63 37 48 22 40 7Z" fill="url(#splash-water)" />
              <path d="M29 56c0 6 4 11 10 13" fill="none" stroke="#efffff" strokeOpacity=".8" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>

          <div className="s-object s-target">
            <svg viewBox="0 0 80 80" role="presentation">
              <circle cx="36" cy="43" r="27" fill="#ff8652" />
              <circle cx="36" cy="43" r="19" fill="none" stroke="#fff4d2" strokeWidth="3" />
              <circle cx="36" cy="43" r="10" fill="none" stroke="#fff4d2" strokeWidth="3" />
              <circle cx="36" cy="43" r="3.5" fill="#ffc857" />
              <path d="m38 41 25-25m-11 0h11v11" fill="none" stroke="#ffc857" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div className="s-object s-calendar">
            <svg viewBox="0 0 80 80" role="presentation">
              <rect x="10" y="16" width="60" height="56" rx="9" fill="#fff3db" />
              <path d="M10 25a9 9 0 0 1 9-9h42a9 9 0 0 1 9 9v9H10v-9Z" fill="#ff8652" />
              <path d="M25 11v15m30-15v15" fill="none" stroke="#fff4d2" strokeWidth="4" strokeLinecap="round" />
              <path d="M22 44h7m9 0h7m9 0h7M22 56h7m9 0h7" fill="none" stroke="#8c6675" strokeWidth="4" strokeLinecap="round" />
              <path d="m51 57 4 4 8-9" fill="none" stroke="#79a96c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div className="s-object s-book">
            <svg viewBox="0 0 96 80" role="presentation">
              <path d="M47 22C35 12 22 11 9 15v49c14-4 27-2 38 8V22Z" fill="#f3dfc5" />
              <path d="M49 22c12-10 25-11 38-7v49c-14-4-27-2-38 8V22Z" fill="#fff5df" />
              <path d="M48 22v50M17 25c9-2 17 0 24 5M17 36c9-2 17 0 24 5m31-16c-7 0-13 2-18 5m18 6c-7 0-13 2-18 5" fill="none" stroke="#b18483" strokeWidth="3" strokeLinecap="round" />
              <path d="M48 22c-11-8-24-9-39-5m40 5c11-8 24-9 38-5" fill="none" stroke="#ffc857" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>

          <div className="s-object s-apple">
            <svg viewBox="0 0 80 88" role="presentation">
              <path d="M40 28c-12-10-28-1-28 17 0 20 13 34 25 34 5 0 7-3 12-3s7 3 12 3c12 0 25-14 25-34 0-18-16-27-28-17-5 4-9 4-18 0Z" fill="#f06b58" />
              <path d="M41 28c0-11 6-18 16-21" fill="none" stroke="#795444" strokeWidth="5" strokeLinecap="round" />
              <path d="M48 12C53 3 66 3 72 8c-4 9-14 13-24 10" fill="#9ecb83" />
              <path d="M26 42c-3 8-1 16 3 21" fill="none" stroke="#ffd0a4" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>

          <div className="s-center-mark">
            <svg viewBox="0 0 64 64">
              <path d="M20 38a12 12 0 0 1 24 0" pathLength="1" />
              <path d="M14 42h36M21 49h22" pathLength="1" />
            </svg>
          </div>
        </div>

      </div>
    </div>
  );
}
