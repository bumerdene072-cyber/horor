import {mountAtlas} from "/atlas.js";
import {researchDesk} from "/chamber.js";
const el = (id) => document.getElementById(id);
const localized = [...document.querySelectorAll("[data-mn]")];
localized.forEach((node) => { node.dataset.en = node.textContent; });
const labels = {
  single: ["One card", "Нэг карт"], three: ["Three cards", "Гурван карт"],
  celtic: ["Celtic Cross", "Кельтийн загалмай"],
  timeline: ["Past / Present / Future", "Өнгөрсөн / Одоо / Ирээдүй"],
  relationship: ["Relationship", "Харилцаа"], career: ["Career", "Ажил мэргэжил"],
  decision: ["Decision", "Шийдвэр"],
};
let locale = localStorage.getItem("horary-lang") === "en" ? "en" : "mn";
let catalog;
let sourceMap = new Map();
let reading;
let busy = false;
let statusText;

const translate = (en, mn) => locale === "mn" ? mn : en;

async function request(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}
function item(type, text) {
  const node = document.createElement(type);
  node.textContent = text;
  return node;
}
function sourceLink(id) {
  const source = sourceMap.get(id);
  const link = item("a", translate("Source", "Эх сурвалж"));
  link.href = "#" + source.id;
  return link;
}
const cardArtwork=Object.freeze({
  "major:0": "https://cdn.tarostarot.com/cards/00-TheFool.webp",
  "major:1": "https://cdn.tarostarot.com/cards/01-TheMagician.webp",
  "major:2": "https://cdn.tarostarot.com/cards/02-TheHighPriestess.webp",
  "major:3": "https://cdn.tarostarot.com/cards/03-TheEmpress.webp",
  "major:4": "https://cdn.tarostarot.com/cards/04-TheEmperor.webp",
  "major:5": "https://cdn.tarostarot.com/cards/05-TheHierophant.webp",
  "major:6": "https://cdn.tarostarot.com/cards/06-TheLovers.webp",
  "major:7": "https://cdn.tarostarot.com/cards/07-TheChariot.webp",
  "major:8": "https://cdn.tarostarot.com/cards/08-Strength.webp",
  "major:9": "https://cdn.tarostarot.com/cards/09-TheHermit.webp",
  "major:10": "https://cdn.tarostarot.com/cards/10-WheelOfFortune.webp",
  "major:11": "https://cdn.tarostarot.com/cards/11-Justice.webp",
  "major:12": "https://cdn.tarostarot.com/cards/12-TheHangedMan.webp",
  "major:13": "https://cdn.tarostarot.com/cards/13-Death.webp",
  "major:14": "https://cdn.tarostarot.com/cards/14-Temperance.webp",
  "major:15": "https://cdn.tarostarot.com/cards/15-TheDevil.webp",
  "major:16": "https://cdn.tarostarot.com/cards/16-TheTower.webp",
  "major:17": "https://cdn.tarostarot.com/cards/17-TheStar.webp",
  "major:18": "https://cdn.tarostarot.com/cards/18-TheMoon.webp",
  "major:19": "https://cdn.tarostarot.com/cards/19-TheSun.webp",
  "major:20": "https://cdn.tarostarot.com/cards/20-Judgement.webp",
  "major:21": "https://cdn.tarostarot.com/cards/21-TheWorld.webp",
  "wands:1": "https://cdn.tarostarot.com/cards/Wands01.webp",
  "wands:2": "https://cdn.tarostarot.com/cards/Wands02.webp",
  "wands:3": "https://cdn.tarostarot.com/cards/Wands03.webp",
  "wands:4": "https://cdn.tarostarot.com/cards/Wands04.webp",
  "wands:5": "https://cdn.tarostarot.com/cards/Wands05.webp",
  "wands:6": "https://cdn.tarostarot.com/cards/Wands06.webp",
  "wands:7": "https://cdn.tarostarot.com/cards/Wands07.webp",
  "wands:8": "https://cdn.tarostarot.com/cards/Wands08.webp",
  "wands:9": "https://cdn.tarostarot.com/cards/Wands09.webp",
  "wands:10": "https://cdn.tarostarot.com/cards/Wands10.webp",
  "wands:11": "https://cdn.tarostarot.com/cards/Wands11.webp",
  "wands:12": "https://cdn.tarostarot.com/cards/Wands12.webp",
  "wands:13": "https://cdn.tarostarot.com/cards/Wands13.webp",
  "wands:14": "https://cdn.tarostarot.com/cards/Wands14.webp",
  "cups:1": "https://cdn.tarostarot.com/cards/Cups01.webp",
  "cups:2": "https://cdn.tarostarot.com/cards/Cups02.webp",
  "cups:3": "https://cdn.tarostarot.com/cards/Cups03.webp",
  "cups:4": "https://cdn.tarostarot.com/cards/Cups04.webp",
  "cups:5": "https://cdn.tarostarot.com/cards/Cups05.webp",
  "cups:6": "https://cdn.tarostarot.com/cards/Cups06.webp",
  "cups:7": "https://cdn.tarostarot.com/cards/Cups07.webp",
  "cups:8": "https://cdn.tarostarot.com/cards/Cups08.webp",
  "cups:9": "https://cdn.tarostarot.com/cards/Cups09.webp",
  "cups:10": "https://cdn.tarostarot.com/cards/Cups10.webp",
  "cups:11": "https://cdn.tarostarot.com/cards/Cups11.webp",
  "cups:12": "https://cdn.tarostarot.com/cards/Cups12.webp",
  "cups:13": "https://cdn.tarostarot.com/cards/Cups13.webp",
  "cups:14": "https://cdn.tarostarot.com/cards/Cups14.webp",
  "swords:1": "https://cdn.tarostarot.com/cards/Swords01.webp",
  "swords:2": "https://cdn.tarostarot.com/cards/Swords02.webp",
  "swords:3": "https://cdn.tarostarot.com/cards/Swords03.webp",
  "swords:4": "https://cdn.tarostarot.com/cards/Swords04.webp",
  "swords:5": "https://cdn.tarostarot.com/cards/Swords05.webp",
  "swords:6": "https://cdn.tarostarot.com/cards/Swords06.webp",
  "swords:7": "https://cdn.tarostarot.com/cards/Swords07.webp",
  "swords:8": "https://cdn.tarostarot.com/cards/Swords08.webp",
  "swords:9": "https://cdn.tarostarot.com/cards/Swords09.webp",
  "swords:10": "https://cdn.tarostarot.com/cards/Swords10.webp",
  "swords:11": "https://cdn.tarostarot.com/cards/Swords11.webp",
  "swords:12": "https://cdn.tarostarot.com/cards/Swords12.webp",
  "swords:13": "https://cdn.tarostarot.com/cards/Swords13.webp",
  "swords:14": "https://cdn.tarostarot.com/cards/Swords14.webp",
  "pentacles:1": "https://cdn.tarostarot.com/cards/Pentacles01.webp",
  "pentacles:2": "https://cdn.tarostarot.com/cards/Pentacles02.webp",
  "pentacles:3": "https://cdn.tarostarot.com/cards/Pentacles03.webp",
  "pentacles:4": "https://cdn.tarostarot.com/cards/Pentacles04.webp",
  "pentacles:5": "https://cdn.tarostarot.com/cards/Pentacles05.webp",
  "pentacles:6": "https://cdn.tarostarot.com/cards/Pentacles06.webp",
  "pentacles:7": "https://cdn.tarostarot.com/cards/Pentacles07.webp",
  "pentacles:8": "https://cdn.tarostarot.com/cards/Pentacles08.webp",
  "pentacles:9": "https://cdn.tarostarot.com/cards/Pentacles09.webp",
  "pentacles:10": "https://cdn.tarostarot.com/cards/Pentacles10.webp",
  "pentacles:11": "https://cdn.tarostarot.com/cards/Pentacles11.webp",
  "pentacles:12": "https://cdn.tarostarot.com/cards/Pentacles12.webp",
  "pentacles:13": "https://cdn.tarostarot.com/cards/Pentacles13.webp",
  "pentacles:14": "https://cdn.tarostarot.com/cards/Pentacles14.webp"
});
function cardElement(card, drawn) {
  const node = document.createElement("article");
  node.className = "card";
  const details = drawn
    ? card["position_" + locale] + " · " + (
      card.orientation === "upright" ? translate("upright", "босоо") : translate("reversed", "урвуу"))
    : (card.suit ?? String(card.card_number).padStart(2, "0"));
  const imageKey=card.arcana==="major" ? "major:"+card.card_number : card.suit.toLowerCase()+":"+card.rank;
  const imageUrl=cardArtwork[imageKey];
  if(imageUrl) {
    const image=document.createElement("img");
    image.src=imageUrl;
    image.alt=card.name+" · Pamela Colman Smith";
    image.loading="lazy";
    image.decoding="async";
    image.width=300;
    image.height=527;
    image.className="historical-tarot-art";
    if(drawn && card.orientation==="reversed") image.classList.add("is-reversed");
    image.addEventListener("error",()=>{image.hidden=true;},{once:true});
    node.append(image);
  }
  node.append(item("p", details), item("h3", card.name), sourceLink(card.source_id));
  if (drawn) {
    const interpretation = card.interpretations.find((entry) => entry.locale === locale);
    if (interpretation) {
      node.append(item("p", interpretation.meaning), sourceLink(interpretation.source_id));
    } else {
      node.append(item("p", translate("Interpretation pending review.", "Тайлбарыг хянаж буй.")));
    }
  }
  return node;
}
function renderCards() {
  const query = el("filter").value.trim().toLowerCase();
  el("cards").replaceChildren(...(catalog?.cards ?? [])
    .filter((card) => card.name.toLowerCase().includes(query))
    .map((card) => cardElement(card, false)));
}
function renderStatus() {
  el("status").textContent = statusText ? translate(...statusText) : "";
}
function render() {
  document.documentElement.lang = locale;
  localized.forEach((node) => { node.textContent = node.dataset[locale]; });
  el("language").textContent = translate("МН", "EN");
  el("language").setAttribute("aria-label",translate("Монгол хэл рүү шилжих","Switch to English"));
  const select = el("spread");
  const previous = select.value;
  select.replaceChildren(...Object.keys(catalog?.spreads ?? {}).map((key) => {
    const option = item("option", translate(...labels[key]));
    option.value = key;
    return option;
  }));
  if (previous) select.value = previous;
  el("submit").disabled = busy || !catalog;
  el("reading").replaceChildren(...(reading?.cards ?? []).map((card,index) => {
    const panel=cardElement(card,true);
    panel.classList.add("revealed-card");
    panel.dataset.delay=String(Math.min(index,4));
    return panel;
  }));
  renderStatus();
  renderCards();
}
el("language").addEventListener("click", () => {
  locale = translate("mn", "en");
  localStorage.setItem("horary-lang", locale);
  deck?.setLabels(deckLabels());
  research.replaceChildren();
  researchDesk(research,"tarot",locale==="mn");
  render();
});
el("filter").addEventListener("input", renderCards);
el("draw").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy || !catalog) return;
  busy = true;
  const { spread, question } = Object.fromEntries(new FormData(event.currentTarget));
  statusText = ["Drawing cards…", "Карт сугалж байна…"];
  render();
  try {
    reading = await request("/api/readings", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spread, question }),
    });
    statusText = ["Cards drawn.", "Карт сугаллаа."];
  } catch {
    statusText = ["Could not draw cards. Try again.", "Карт сугалж чадсангүй. Дахин оролдоно уу."];
  } finally {
    busy = false;
    render();
  }
});
function deckLabels() {
  return {
    label:translate("3D Tarot deck · Drag or use arrow keys","3D Тароны хөзөр · Чирж эсвэл суман товчоор эргүүлнэ"),
    resetLabel:translate("Reset","Сэргээх"),
    pauseLabel:translate("Pause","Зогсоох"),
    resumeLabel:translate("Resume","Үргэлжлүүлэх"),
  };
}
const deck = mountAtlas(el("tarot-visual"),{kind:"tarot",...deckLabels()});
const research = el("tarot-research");
researchDesk(research,"tarot",locale==="mn");
render();
Promise.all([request("/api/catalog"), request("/api/sources")]).then(([data, bibliography]) => {
  catalog = data;
  sourceMap = new Map(bibliography.sources.map((source) => [source.id, source]));
  for (const source of sourceMap.values()) {
    const row = item("li", source.author + " · ");
    row.id = source.id;
    const link = item("a", source.title);
    link.href = source.url;
    row.append(link);
    el("bibliography").append(row);
  }
  render();
}).catch(() => {
  statusText = ["Could not load the catalogue.", "Каталог ачаалагдсангүй."];
  render();
});
