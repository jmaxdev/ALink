import ReactDOM from "react-dom/client";
import "react-circular-progressbar/dist/styles.css";
import App from "./App";
import "./styles/global.css";

document.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const isDevtoolsShortcut =
    event.key === "F12" ||
    ((event.ctrlKey || event.metaKey) &&
      event.shiftKey &&
      (key === "i" || key === "j" || key === "c")) ||
    ((event.ctrlKey || event.metaKey) && key === "u");

  if (isDevtoolsShortcut) {
    event.preventDefault();
  }
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <App />,
);
