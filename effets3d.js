// Décor 3D et cartes inclinables : uniquement visuel, aucune donnée n'est touchée
(() => {
  const el = (balise, classe, enfants = []) => { const n = document.createElement(balise); n.className = classe; n.append(...enfants); return n; };
  const cube = () => el("span", "cube", Array.from({ length: 6 }, () => el("i", "")));
  const formes = el("div", "", [["f1", cube()], ["f2", cube()], ["f3", cube()], ["f4", el("div", "bille")], ["f5", el("div", "bille")]].map(([c, f]) => el("div", "flottant " + c, [f])));
  formes.id = "formes";
  const sol = el("div", ""); sol.id = "sol";
  const decor = el("div", "", [sol, formes]); decor.id = "decor"; decor.setAttribute("aria-hidden", "true");
  document.body.prepend(decor);
  const logo = cube(); logo.setAttribute("aria-hidden", "true");
  document.querySelector("header strong").prepend(logo);

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !window.matchMedia("(hover: hover)").matches) return;
  let carte = null;
  const poser = () => { if (carte) carte.style.transform = ""; carte = null; };
  document.addEventListener("pointermove", (e) => {
    const x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5;
    formes.style.transform = "rotateY(" + (x * 10) + "deg) rotateX(" + (-y * 10) + "deg)";
    const cible = e.target.closest ? e.target.closest(".cartes button") : null;
    if (cible !== carte) poser();
    if (!cible) return;
    carte = cible;
    const r = cible.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
    cible.style.transform = "perspective(900px) rotateX(" + (-dy * 10) + "deg) rotateY(" + (dx * 7) + "deg) translateZ(12px)";
  });
  document.addEventListener("pointerleave", poser);
})();
