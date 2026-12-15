import { useEffect, useState } from "react";
import App from "./App.tsx";
import Christmas from "./Christmas.tsx";
import Decor from "./Decor.tsx";
import { setFaviconTheme } from "./favicon";

// The Christmas version is the main page. The regular Master Mix lives at #classic.
type View = "christmas" | "classic";
const readView = (): View =>
  window.location.hash === "#classic" ? "classic" : "christmas";

export default function Root() {
  const [view, setView] = useState<View>(readView);

  useEffect(() => {
    const onHashChange = () => {
      setView(readView());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("xmas", view === "christmas");
    document.title =
      view === "christmas" ? "BIR Christmas Mix" : "BIR Master Mix";
    setFaviconTheme(view);
  }, [view]);

  return (
    <>
      {view === "christmas" && <Decor />}
      <nav className="switch">
        {view === "christmas" ? (
          <a href="#classic">See the regular Master Mix</a>
        ) : (
          <a href="#">🎄 Back to the Christmas Mix</a>
        )}
      </nav>
      {view === "christmas" ? <Christmas /> : <App />}
    </>
  );
}
