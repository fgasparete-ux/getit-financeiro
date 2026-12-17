import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";
ReactDOM.createRoot(document.getElementById("root")).render(<App />);

// posição do mouse dentro do card, para o contorno que acende
const CARDS = ".kpi, .bloco, .heroi, .resumo";
document.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  const card = e.target.closest?.(CARDS);
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${e.clientX - r.left}px`);
  card.style.setProperty("--my", `${e.clientY - r.top}px`);
  if (card.classList.contains("kpi")) {
    // inclinação 3D leve (até 8 graus)
    card.style.setProperty("--rx", `${((e.clientX - r.left) / r.width - 0.5) * 16}deg`);
    card.style.setProperty("--ry", `${(0.5 - (e.clientY - r.top) / r.height) * 16}deg`);
  }
}, { passive: true });
