const zh = document.documentElement.lang === "zh-Hans";
const select = (s) => document.querySelector(s);
const cards = [...document.querySelectorAll(".project")];
const photos = document.querySelectorAll(".photos img");
const modal = select("dialog");
const stories = zh ? [
  "一棵老树定下了住宅的轮廓。二楼向后退，让开枝叶，也留出一方有顶露台。即使下着大雨，一家人仍能在户外用餐。",
  "两翼办公楼沿着露天庭院弯曲展开。从街上望去，楼宇之间框出一线天空。走进楼里，每层都能沿着弧线看到庭院不同的一面。",
  "餐桌位于家中各处动线的交汇点。清晨，阳光穿过玻璃移门洒满整个房间。到了最热的午后，拉上门便能隔开露台的热气。",
] : [
  "A mature tree sets the line of the house. The upper floor steps back from its branches, leaving a sheltered terrace where the family can eat outside even during a downpour.",
  "Two office wings bend around an open court. From the street, the gap between them frames a narrow slice of sky. Inside, the curved edge gives each floor a different view across the courtyard.",
  "The dining table sits at the hinge of this home. A sliding glass wall lets morning light travel across the room while keeping the terrace separate during the hottest hours.",
];
const plates = [...document.querySelectorAll(".sheet img")];
const stage = select(".drawing-stage");
const hero = select(".hero");
const slider = select("#split");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let current = 0;
let detail = 0;
let drawing = false;
let coverage = 25;
let progress = 0;
let anchor = null;
const notes = zh ? [
  "二楼向后退，为老树留出空间。",
  "两翼向内弯曲，框出一线天空。",
  "滑动玻璃隔断，让晨光穿过餐厅。",
] : [
  "The upper floor steps back to give the tree room to grow.",
  "Two curved wings frame a ribbon of sky.",
  "Sliding glass lets the morning light reach the table.",
];
const note = select(".annotation i");
note.textContent = notes[0];
const mask = select(".drawing");
const sheet = select(".sheet");
const ruler = select(".ruler");
let dragging = false;

function compare(value) {
  coverage = Math.min(100, Math.max(0, value));
  const x = (100 - coverage).toFixed(2) + "%";
  // Slide the mask and its contents in opposite directions to keep both views aligned.
  mask.style.transform = "translateX(" + x + ")";
  sheet.style.transform = "translateX(-" + x + ")";
  ruler.style.transform = "translateX(" + x + ")";
  slider.style.left = "clamp(calc(30px - " + x + "), 0px, calc(100% - 30px - " + x + "))";
  slider.setAttribute("aria-valuenow", Math.round(coverage));
  slider.setAttribute("aria-valuetext", Math.round(coverage) + (zh ? "% 图纸" : "% drawing"));
  hero.classList.toggle("right-edge", coverage < 12);
  hero.classList.toggle("annotate", coverage >= 72 && !dragging);
  hero.classList.toggle("tracing", coverage > 34 || dragging);
}

function adjust(value) {
  compare(value);
  anchor = { progress, coverage };
}
slider.onpointerdown = e => {
  if (e.button || dragging) return;
  dragging = true;
  slider.setPointerCapture(e.pointerId);
  hero.classList.add("dragging");
  adjust(coverage);
};
slider.onpointermove = e => {
  if (dragging && slider.hasPointerCapture(e.pointerId))
    adjust(100 * (1 - e.clientX / hero.clientWidth));
};
slider.onlostpointercapture = () => {
  dragging = false;
  hero.classList.remove("dragging");
  compare(coverage);
};
slider.onkeydown = e => {
  const values = {ArrowRight: coverage - 5, ArrowLeft: coverage + 5,
    ArrowUp: coverage + 5, ArrowDown: coverage - 5, Home: 0, End: 100};
  if (Object.hasOwn(values, e.key)) {
    e.preventDefault();
    adjust(values[e.key]);
  }
};

let queued = false;
function paint() {
  queued = false;
  if (progress === 1 && scrollY > stage.offsetHeight && !reduced.matches) return;
  const distance = stage.offsetHeight - hero.offsetHeight;
  const next = distance > 0 ? Math.min(1, Math.max(0, scrollY / distance)) : 0;
  if (!dragging && next !== progress) {
    // Continue from the manually selected split without a jump.
    if (!next || next === 1) anchor = null;
    if (anchor) {
      const end = next > anchor.progress ? 1 : 0;
      const fraction = (next - anchor.progress) / (end - anchor.progress);
      compare(anchor.coverage + ((end ? 100 : 25) - anchor.coverage) * fraction);
    } else {
      compare(25 + 75 * next * next * (3 - 2 * next));
    }
    progress = next;
  }
}
function schedule() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(paint);
  }
}
addEventListener("scroll", schedule, {passive:true});
addEventListener("resize", schedule);
addEventListener("pageshow", schedule);
compare(coverage);
paint();

function advance(step) {
  plates[current].classList.remove("active");
  photos[current].classList.remove("active");
  current = (current + step + cards.length) % cards.length;
  note.textContent = notes[current];
  plates[current].classList.add("active");
  select(".plate b").textContent = "0" + (current + 1);
  photos[current].classList.add("active");
  select(".counter b").textContent = "0" + (current + 1);
  select(".track").style.setProperty("--offset", current * 100 + "%");
  const card = cards[current];
  select(".featured span").replaceChildren(
    card.querySelector(".name").textContent,
    card.querySelector("small").cloneNode(true),
  );
}

function toggleDrawing(on) {
  drawing = on;
  const photo = cards[detail].querySelector("img");
  const img = select("dialog img");
  img.src = on ? plates[detail].src : photo.currentSrc || photo.src;
  img.alt = on ? (zh ? "透视图 · " : "Perspective drawing of ") + cards[detail].querySelector(".name").textContent : photo.alt;
  select("#trace").textContent = zh ? (on ? "查看照片" : "查看图纸") : (on ? "View photograph" : "View drawing");
}
select("#trace").onclick = () => toggleDrawing(!drawing);
select("#more").onclick = () => showProject((detail + 1) % cards.length);
function showProject(index) {
  detail = index;
  toggleDrawing(false);
  const card = cards[index];
  select("#title").textContent = card.querySelector(".name").textContent;
  select("dialog small").textContent = card.querySelector("small").textContent;
  select("dialog p").textContent = stories[index];
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}

select("#prev").onclick = () => advance(-1);
select("#next").onclick = () => advance(1);
select(".featured").onclick = () => showProject(current);
cards.forEach((card, i) => (card.onclick = () => showProject(i)));
const menu = select("#menu");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.textContent = zh ? (open ? "关闭" : "菜单") : (open ? "Close" : "Menu");
}
menu.onclick = () => toggleMenu(menu.getAttribute("aria-expanded") !== "true");
select("nav").onclick = () => toggleMenu(false);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggleMenu(false);
});

const reveal = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      reveal.unobserve(entry.target);
    }
  }
}, {threshold: 0.08});
if (!reduced.matches) {
  for (const item of [...cards, select("#practice img")]) {
    item.classList.add("reveal");
    reveal.observe(item);
  }
}
