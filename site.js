const select = (s) => document.querySelector(s);
const cards = [...document.querySelectorAll(".project")];
const photos = document.querySelectorAll(".photos img");
const modal = select("dialog");
const stories = [
  "A mature tree sets the line of the house. The upper floor steps back from its branches, leaving a sheltered terrace where the family can eat outside even during a downpour.",
  "Two office wings bend around an open court. From the street, the gap between them frames a narrow slice of sky. Inside, the curved edge gives each floor a different view across the courtyard.",
  "The dining table sits at the hinge of this home. A sliding glass wall lets morning light travel across the room while keeping the terrace separate during the hottest hours.",
];
let current = 0;

function advance(step) {
  photos[current].classList.remove("active");
  current = (current + step + cards.length) % cards.length;
  photos[current].classList.add("active");
  select(".counter b").textContent = "0" + (current + 1);
  select(".track").style.setProperty("--offset", current * 100 + "%");
  const card = cards[current];
  select(".featured span").replaceChildren(
    card.querySelector(".name").textContent,
    card.querySelector("small").cloneNode(true),
  );
}

function showProject(index) {
  const card = cards[index];
  const photo = card.querySelector("img");
  select("dialog img").src = photo.currentSrc || photo.src;
  select("dialog img").alt = photo.alt;
  select("#title").textContent = card.querySelector(".name").textContent;
  select("dialog small").textContent = card.querySelector("small").textContent;
  select("dialog p").textContent = stories[index];
  modal.showModal();
  modal.scrollTop = 0;
}

select("#prev").onclick = () => advance(-1);
select("#next").onclick = () => advance(1);
select(".featured").onclick = () => showProject(current);
cards.forEach((card, i) => (card.onclick = () => showProject(i)));
const menu = select("#menu");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.textContent = open ? "Close" : "Menu";
}
menu.onclick = () => toggleMenu(menu.getAttribute("aria-expanded") !== "true");
select("nav").onclick = () => toggleMenu(false);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggleMenu(false);
});
