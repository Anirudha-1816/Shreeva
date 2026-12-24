import LandingDesktop from "./LandingDesktop";
import LandingMobile from "./LandingMobile";

export default function LandingPage() {
  return (
    <div className="overflow-x-clip">
      <div className="md:hidden">
        <LandingMobile ready />
      </div>
      <div className="hidden md:block">
        <LandingDesktop ready />
      </div>
    </div>
  );
}
