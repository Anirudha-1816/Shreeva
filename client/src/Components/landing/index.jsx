import { useNavigate } from "react-router";
import Splash from "./Splash";

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <Splash onDone={() => navigate("/signup", { replace: true })} />
  );
}
