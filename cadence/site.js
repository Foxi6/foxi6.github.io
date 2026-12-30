// La suite du téléchargement : une fois le fichier demandé, la page montre comment l'installer.
const surOrdinateur = matchMedia("(hover: hover) and (pointer: fine)").matches;
for (const lien of document.querySelectorAll("[data-telecharger]")) {
  lien.addEventListener("click", () => {
    document.querySelector(".lance").textContent = surOrdinateur
      ? "Le téléchargement a commencé, mais ce fichier s’ouvre sur un téléphone Android. Le plus simple : ouvre cette page dessus, avec le code en haut."
      : "Le téléchargement a commencé. Dès qu’il est fini, passe à l’étape 2.";
    setTimeout(() => document.querySelector("#installer").scrollIntoView(), 300);
  });
}
