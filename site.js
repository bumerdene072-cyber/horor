import {chamber, cinematicStage} from "/chamber.js";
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
function cardElement(card, drawn) {
  const node = document.createElement("article");
  node.className = "card";
  const details = drawn
    ? card["position_" + locale] + " · " + (
      card.orientation === "upright" ? translate("upright", "босоо") : translate("reversed", "урвуу"))
    : (card.suit ?? String(card.card_number).padStart(2, "0"));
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
const deckScene=chamber(el("tarot-visual"),{kind:"tarot",label:translate("3D Tarot deck","3D Тароны хөзөр"),
  drag:translate("Drag or use arrow keys to rotate","Чирж эсвэл суман товчоор эргүүлнэ"),
  resetLabel:translate("Reset view","Анхны харагдац")});
cinematicStage(document.querySelector(".cinema-hero"),deckScene ? el("tarot-visual") : null,{
  openLabel:translate("Inspect in 3D","3D-ээр судлах"),closeLabel:translate("Close 3D view","3D харагдацыг хаах"),
});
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
