import { createRoot } from "react-dom/client";
import Home from "./app/page";
import PrivacyPolicy from "./app/privacy/content";
import "./app/globals.css";
const privacy = window.location.pathname.replace(/\/$/, "") === "/privacy";
if (privacy) {
  document.title = "Privacy Policy — BolKarar";
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute(
      "content",
      "How BolKarar handles voice, AI and work records.",
    );
  document
    .querySelector('meta[property="og:title"]')
    ?.setAttribute("content", document.title);
  document
    .querySelector('meta[property="og:description"]')
    ?.setAttribute(
      "content",
      "How BolKarar handles voice, AI and work records.",
    );
  document.querySelector('meta[property="og:image"]')?.remove();
  document
    .querySelector('meta[name="twitter:card"]')
    ?.setAttribute("content", "summary");
}
createRoot(document.getElementById("root")!).render(
  privacy ? <PrivacyPolicy /> : <Home />,
);
