import { useState, useSyncExternalStore } from "react";
import { MotionConfig } from "framer-motion";
import Splash from "./Splash";
import LandingMobile from "./LandingMobile";
import LandingDesktop from "./LandingDesktop";

const QUERY = "(min-width: 1024px)";
const KEY = "shreeva-splash-seen";

function subscribe(onChange) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function wasSeen() {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export default function LandingPage() {
  const isDesktop = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
  const [ready, setReady] = useState(wasSeen);
  const Layout = isDesktop ? LandingDesktop : LandingMobile;

  function finishSplash() {
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      // storage is blocked, splash will just play again
    }
    setReady(true);
  }

  return (
    <MotionConfig reducedMotion="user">
      {!ready && <Splash onDone={finishSplash} />}
      <div inert={!ready} className="min-h-dvh overflow-x-clip bg-[#120b22] text-[#fff7ee]">
        <Layout ready={ready} />
      </div>
    </MotionConfig>
  );
}
