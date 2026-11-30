import {chamber, cinematicStage, researchDesk} from "/chamber.js";
const EN = 0, MN = 1;
let language = localStorage.getItem("horary-lang") === "en" ? EN : MN;
const terms = {
  universe: ["Universe", "Сансар"], zodiac: ["Zodiac", "Зодиак"], tarot: ["Tarot", "Таро"],
  "birth-chart": ["Birth chart", "Төрөхийн зураглал"], compatibility: ["Synastry", "Хосын зураглал"],
  horary: ["Horary", "Хорар"], moon: ["Moon", "Сар"],
  aries: ["Aries","Хонь"], taurus: ["Taurus","Үхэр"], gemini: ["Gemini","Ихэр"], cancer: ["Cancer","Мэлхий"],
  leo: ["Leo","Арслан"], virgo: ["Virgo","Охин"], libra: ["Libra","Жинлүүр"], scorpio: ["Scorpio","Хилэнц"],
  sagittarius: ["Sagittarius","Нум"], capricorn: ["Capricorn","Матар"], aquarius: ["Aquarius","Хумх"], pisces: ["Pisces","Загас"],
  Sun: ["Sun","Нар"], Moon: ["Moon","Сар"], Mercury: ["Mercury","Буд"], Venus: ["Venus","Сугар"],
  Mars: ["Mars","Ангараг"], Jupiter: ["Jupiter","Бархасбадь"], Saturn: ["Saturn","Санчир"],
  Uranus: ["Uranus","Тэнгэрийн ван"], Neptune: ["Neptune","Далайн ван"], Pluto: ["Pluto","Дэлхий ван"],
  fire: ["Fire","Гал"], earth: ["Earth","Шороо"], air: ["Air","Агаар"], water: ["Water","Ус"],
  cardinal: ["Cardinal","Эхлүүлэгч"], fixed: ["Fixed","Тогтмол"], mutable: ["Mutable","Хувьсамтгай"],
  domicile: ["Domicile","Өөрийн орд"], detriment: ["Detriment","Эсрэг орд"],
  exaltation: ["Exaltation","Өргөмжлөл"], fall: ["Fall","Уналт"],
  cazimi: ["Cazimi","Нарны төвд"], combust: ["Combust","Наранд шатсан"],
  "under-beams": ["Under the beams","Нарны туяан дор"],
  conjunction: ["Conjunction","Нийлэлт"], sextile: ["Sextile","Секстиль"], square: ["Square","Квадрат"],
  trine: ["Trine","Трин"], opposition: ["Opposition","Эсрэгцэл"],
};
const t = (en, mn) => [en, mn][language];
const word = (id) => terms[id]?.[language] ?? id;
const path = location.pathname.split("/").filter(Boolean);
const route = path[0] || "universe";
const main = document.getElementById("content");

function node(tag, text, attrs = {}) {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  return element;
}
function link(url, text) { return node("a", text, {href: url}); }
function field(parent, name, label, attrs = {}, initial = "") {
  const input = node("input", null, {name, id: name, required: "", ...attrs});
  input.value = initial;
  parent.append(node("label", label, {for: name}), input);
}
function list(parent, entries) {
  const ul = node("ul", null, {class: "result-list"});
  ul.append(...entries.map((entry) => node("li", entry)));
  parent.append(ul);
}
async function api(url, data) {
  const response = await fetch(url, data ? {
    method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(data),
  } : {});
  const value = await response.json();
  if (!response.ok) throw new Error(value.error);
  return value;
}
function message(error) {
  if (error.message === "ambiguous-or-missing-local-time") return t(
    "This local time is ambiguous or does not exist due to a time-zone change.",
    "Цагийн бүсийн шилжилтээс болж энэ цаг давхардсан эсвэл байхгүй байна.");
  return t("Check your inputs and try again.", "Утгуудаа шалгаад дахин оролдоно уу.");
}
function asyncForm(form, output, action) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    output.textContent = t("Calculating…", "Тооцоолж байна…");
    try {
      await action(Object.fromEntries(new FormData(form)));
    } catch (error) {
      output.textContent = message(error);
    } finally {
      button.disabled = false;
    }
  });
}
function resultContainer(section) {
  const result = node("div", null, {class: "results", "aria-live": "polite"});
  section.append(result);
  return result;
}
function chartInputs(form, prefix, title) {
  const group = node("fieldset");
  group.append(node("legend", title));
  field(group, prefix+"local", t("Local date and time", "Орон нутгийн огноо, цаг"), {type: "datetime-local", step: "1"});
  field(group, prefix+"timezone", t("IANA time zone", "IANA цагийн бүс"), {maxlength: "80"}, "Asia/Ulaanbaatar");
  field(group, prefix+"latitude", t("Latitude", "Өргөрөг"), {type: "number", min: "-89.9", max: "89.9", step: "any"}, "47.918");
  field(group, prefix+"longitude", t("Longitude", "Уртраг"), {type: "number", min: "-180", max: "180", step: "any"}, "106.917");
  form.append(group);
}
function chartInput(data, prefix = "") {
  const local = data[prefix+"local"];
  return {local: local.length === 16 ? local+":00" : local, timezone: data[prefix+"timezone"],
    latitude: Number(data[prefix+"latitude"]), longitude: Number(data[prefix+"longitude"])};
}
const angle = (n) => n.toFixed(2) + "°";
function svg(tag, attributes, text) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key,value] of Object.entries(attributes)) element.setAttribute(key, value);
  if (text) element.textContent = text;
  return element;
}
function wheel(data) {
  const image = svg("svg", {viewBox: "0 0 360 360", class: "chart-wheel", role: "img",
    "aria-label": t("Calculated chart wheel", "Тооцоолсон зураглалын тойрог")});
  const point = (degree, radius) => {
    const theta = (degree-data.ascendant)*Math.PI/180;
    return [180-radius*Math.cos(theta), 180+radius*Math.sin(theta)];
  };
  for (const r of [162, 139, 57]) image.append(svg("circle", {cx: 180, cy: 180, r, fill: "none"}));
  data.houses.forEach((degree, index) => {
    const [x1,y1] = point(degree,57), [x2,y2] = point(degree,162);
    const [x,y] = point(degree+15,150);
    image.append(svg("line",{x1,y1,x2,y2}),svg("text",{x,y},String(index+1)));
  });
  data.planets.forEach((planet) => {
    const [cx,cy] = point(planet.longitude,120);
    const dot = svg("circle", {cx,cy,r:4,class:"planet-dot"});
    dot.append(svg("title", {}, word(planet.body)+" "+angle(planet.longitude)));
    image.append(dot);
  });
  return image;
}
function showAspects(output, aspects) {
  output.append(node("h3", t("Aspects", "Аспектууд")));
  if (!aspects.length) output.append(node("p", t("No aspects within 6°.", "6°-ын дотор аспект алга.")));
  else list(output, aspects.map((a) => {
    const state = {applying:t("applying","ойртож буй"), separating:t("separating","холдож буй"), exact:t("exact","яг")};
    return word(a.a)+" · "+word(a.b)+" · "+word(a.aspect)+" · "+angle(a.orb)
      +(a.state ? " · "+state[a.state] : "");
  }));
}
function sceneOptions(kind,label) {
  return {kind,label,drag:t("Drag or use the arrow keys to rotate","Чирж эсвэл суман товчоор эргүүлнэ"),
    resetLabel:t("Reset view","Анхны харагдац")};
}
function showChart(output, data, includeScene=true) {
  if (includeScene) {
    const scene=node("div",null,{class:"chart-stage"});
    output.append(scene);
    chamber(scene,{...sceneOptions(route,t("Calculated 3D chart","Тооцоолсон 3D зураглал")),charts:[data]});
  }
  output.append(node("p", t("Tropical zodiac · Equal houses", "Тропик зодиак · Тэнцүү ордны систем")+" · "+data.utc),
    node("p", t("Ascendant", "Асцендент")+" "+word(data.ascendant_sign)+" "+angle(data.ascendant)
      +" · MC "+angle(data.midheaven)+" · "+t("Moon elongation","Сарны элонгаци")+" "+angle(data.moon_elongation)),
    wheel(data));
  list(output, data.planets.map((p) => word(p.body)+" · "+word(p.sign)+" · "+angle(p.longitude)
    +" · "+t("House","Орд")+" "+p.house+(p.retrograde ? " · R" : "")));
}
function paidReport(output, order) {
  async function check() {
    output.textContent = t("Checking payment…","Төлбөр шалгаж байна…");
    try {
      const response = await api("/api/reports/"+order);
      if (response.status === "paid") {
        renderReport(output,response.report);
        if (response.tier === "detailed") {
          output.append(link("/api/reports/"+order+"/pdf",t("Download PDF","PDF татах")));
        }
        output.append(node("p",t("Save this page to reopen the report in this browser.",
          "Энэ холбоосыг хадгалаад тайлангаа энэ браузераас дахин нээгээрэй.")));
        return;
      }
      output.textContent = t("Payment is pending.","Төлбөр хараахан баталгаажаагүй байна.");
    } catch {
      output.textContent = t("Could not check this report.","Энэ тайланг шалгаж чадсангүй.");
    }
    const refresh = node("button",t("Check again","Дахин шалгах"),{type:"button"});
    refresh.addEventListener("click",check);
    output.append(refresh);
  }
  check();
}

function renderReport(output, result) {
  output.replaceChildren();
  showChart(output,result);
  showAspects(output,result.aspects);
    if (result.rules) {
      output.append(node("h3",t("Traditional significators","Уламжлалт сигнификатор")),node("p",result.question));
      list(output,result.rules.map((rule) => t("House","Орд")+" "+rule.house+" · "+word(rule.sign)+" → "+word(rule.significator)));
      if (result.conditions) {
      output.append(node("h3",t("Planetary conditions","Гарагийн төлөв")));
      list(output,(result.conditions ?? []).map((entry) => {
        const flags = ["domicile","detriment","exaltation","fall"].filter((key) => entry[key]);
        if (entry.solar_condition) flags.push(entry.solar_condition);
        return word(entry.body)+" · "+(flags.map(word).join(" · ") || "—");
      }));
      output.append(node("h3",t("Domicile reception","Өөрийн ордоор хүлээн авах")));
      list(output,(result.receptions ?? []).map((entry) => word(entry.host)+" ← "+word(entry.guest)));
      }
      output.append(node("p",t("Equal-house adaptation. The report applies selected traditional rules.",
        "Тэнцүү ордны хувилбар. Тайланд уламжлалт дүрмүүдээс сонгон хэрэглэсэн.")),
        link("/tarot#lilly-1647","William Lilly · Christian Astrology"));
    }
}

function reportOffer(output, preview, input) {
  output.replaceChildren(node("p", preview.utc+" · "+t("Ascendant","Асцендент")+" "+
    word(preview.ascendant_sign)+" "+angle(preview.ascendant)));
  const offers = node("div",null,{class:"grid"});
  const status = node("p",null,{role:"status"});
  for (const [tier,title,details] of [
    ["standard",t("One report","Нэг тайлан"),t("Chart, significators and aspects.","Зураглал, сигнификатор, аспект.")],
    ["detailed",t("Detailed report + PDF","Нарийвчилсан тайлал + PDF"),t("Adds planetary conditions, domicile reception and downloadable PDF.","Гарагийн төлөв, хүлээн авалт, татаж авах PDF.")],
  ]) {
    const card = node("article",null,{class:"card"});
    const price = new Intl.NumberFormat("en").format(preview.prices[tier]);
    const pay = node("button",t("Pay","Төлөх")+" "+price+"₮",{type:"button",class:"primary"});
    pay.addEventListener("click",async () => {
      const buttons = [...offers.querySelectorAll("button")];
      buttons.forEach((button) => { button.disabled = true; });
      status.textContent = t("Opening Wire checkout…","Wire төлбөрийн хуудас нээж байна…");
      try {
        const checkout = await api("/api/checkout",{tier,chart:input});
        location.assign(checkout.url);
      } catch {
        status.textContent = t("Checkout is unavailable. Try again.","Төлбөрийн хуудас нээгдсэнгүй. Дахин оролдоно уу.");
        buttons.forEach((button) => { button.disabled = false; });
      }
    });
    card.append(node("h3",title),node("p",details),pay);
    offers.append(card);
  }
  output.append(offers,status);
}

function chartPage(section) {
  const order = new URLSearchParams(location.search).get("order");
  if (route === "horary" && /^[a-f0-9]{32}$/.test(order ?? "")) {
    paidReport(resultContainer(section),order);
    section.append(link("/horary",t("New report","Шинэ тайлан")));
    return;
  }
  const form = node("form");
  if (route === "compatibility") {
    chartInputs(form,"a_",t("Person A","А хүн"));
    chartInputs(form,"b_",t("Person B","Б хүн"));
  } else chartInputs(form,"",t("Time and location","Цаг ба байршил"));
  if (route === "horary") {
    field(form,"question",t("Question","Асуулт"),{maxlength:"500"});
    const select = node("select",null,{name:"category",id:"category"});
    for (const [id,en,mn] of [["general","General","Ерөнхий"],["relationship","Relationship","Харилцаа"],["career","Career","Ажил"],["money","Money","Мөнгө"],["property","Property","Үл хөдлөх"],["travel","Travel","Аялал"],["education","Education","Боловсрол"]]) {
      select.append(node("option",t(en,mn),{value:id}));
    }
    form.append(node("label",t("Topic","Сэдэв"),{for:"category"}),select);
  }
  form.append(node("button",t("Calculate","Тооцоолох"),{class:"primary"}));
  section.append(form);
  const output = resultContainer(section);
  asyncForm(form,output,async (fields) => {
    const input = route === "compatibility" ? {a:chartInput(fields,"a_"),b:chartInput(fields,"b_")} : chartInput(fields);
    if (route === "horary") Object.assign(input,{category:fields.category,question:fields.question});
    const result = await api("/api/"+(route === "birth-chart" ? "chart" : route),input);
    if (route === "horary") { reportOffer(output,result,input); return; }
    output.replaceChildren();
    if (route === "compatibility") {
      chamber(output,{...sceneOptions(route,t("Two calculated charts in 3D","Хоёр хүний тооцоолсон 3D зураглал")),charts:[result.a,result.b]});
      output.append(node("h2",t("Person A","А хүн")));
      showChart(output,result.a,false);
      output.append(node("h2",t("Person B","Б хүн")));
      showChart(output,result.b,false);
    } else showChart(output,result);
    showAspects(output,result.aspects);
    output.append(link("/tarot#astronomy-engine","Astronomy Engine 2.1.19"));
  });
}
function moonPage(section,scene) {
  const form = node("form");
  field(form,"month",t("Month (UTC)","Сар (UTC)"),{type:"month",min:"1900-01",max:"2100-12"},
    new Date().toISOString().slice(0,7));
  form.append(node("button",t("View lunar phases","Сарны мөчлөг харах"),{class:"primary"}));
  section.append(form);
  const output = resultContainer(section);
  asyncForm(form,output,async ({month}) => {
    const data = await api("/api/moon?month="+encodeURIComponent(month));
    const phases = [t("New Moon","Шинэ сар"),t("First quarter","Эхний дөрөвний нэг"),
      t("Full Moon","Тэргэл сар"),t("Last quarter","Сүүлийн дөрөвний нэг")];
    output.replaceChildren();
    const timeline=node("div",null,{class:"phase-timeline"});
    const buttons=data.events.map(event=>{
      const button=node("button",null,{type:"button","aria-pressed":"false"});
      button.append(node("span",phases[event.quarter]),node("small",event.utc));
      button.addEventListener("click",()=>{
        buttons.forEach(item=>item.setAttribute("aria-pressed",String(item===button)));
        scene?.setPhase(event.quarter);
      });
      return button;
    });
    timeline.append(...buttons);
    output.append(timeline);
    buttons[0]?.click();
    output.append(link("/tarot#astronomy-engine","Astronomy Engine 2.1.19"));
  });
  form.requestSubmit();
}
async function zodiacPage(section,scene) {
  const output = resultContainer(section);
  try {
    const data = await api("/api/zodiac");
    scene?.setSigns(data.signs);
    const grid = node("div",null,{class:"grid"});
    const cards = path[1] ? data.signs.filter((entry) => entry.id === path[1]) : data.signs;
    for (const entry of cards) {
      const card = node("article",null,{class:"card"});
      const title = node("h3");
      title.append(link("/zodiac/"+entry.id,entry.symbol+" "+word(entry.id)));
      card.append(title,node("p",entry.from+"° ≤ λ < "+entry.to+"°"),
        node("p",word(entry.element)+" · "+word(entry.modality)),
        node("p",t("Traditional ruler","Уламжлалт захирагч")+" · "+word(entry.ruler)),
        node("p",["exaltation","detriment","fall"].filter((key) => entry[key])
          .map((key) => word(key)+" · "+word(entry[key])).join(" / ")),
        link("/tarot#lilly-1647",t("Source","Эх сурвалж")));
      grid.append(card);
    }
    if (path[1]) output.append(link("/zodiac",t("All signs","Бүх орд")));
    output.append(node("p",t("Traditional Western · Tropical","Өрнийн уламжлалт · Тропик")),grid);
  } catch (error) { output.textContent = message(error); }
}
function destinationConsole() {
  const hall=node("section",null,{class:"temple-hall","aria-labelledby":"temple-title"});
  hall.dataset.world="all";
  const scenery=node("div",null,{class:"temple-scenery","aria-hidden":"true"});
  const intro=node("div",null,{class:"temple-intro"});
  const title=node("h1","HORARY",{id:"temple-title"});
  const tagline=node("p","DISCOVER YOUR DESTINY",{class:"temple-tagline"});
  const description=node("p",t("Explore the cosmos, uncover ancient wisdom, and discover the hidden patterns of the universe.",
    "Сансар огторгуйгаар аялж, эртний мэдлэг болон тэнгэрийн зүй тогтлыг судлаарай."));
  const start=link("#temple-worlds",t("Enter Observatory ↗","Ажиглалтын ордонд нэвтрэх ↗"));
  start.className="temple-enter";
  intro.append(title,tagline,description,start);
  const worlds=node("div",null,{class:"temple-worlds",id:"temple-worlds","aria-label":t("Celestial worlds","Сансрын ертөнцүүд")});
  const search=node("dialog",null,{class:"temple-inspector","aria-label":t("Search","Хайх")});
  const query=node("input",null,{type:"search","aria-label":t("Search destinations","Хэсгүүдээс хайх")});
  const searchResults=node("ul");
  const done=node("button",t("Close","Хаах"),{type:"button"});
  search.append(query,searchResults,done);
  const header=document.querySelector(".universe-page header");
  const searchButton=node("button",t("Search","Хайх"),{type:"button",class:"temple-nav-control"});
  const theme=node("button","☼ / ☾",{type:"button","aria-label":t("Change lighting","Гэрэлтүүлэг солих"),"aria-pressed":"false",class:"temple-nav-control"});
  header.append(searchButton,theme);
  searchButton.addEventListener("click",()=>{search.showModal();query.focus();});
  done.addEventListener("click",()=>search.close());
  const destinations=["moon","zodiac","tarot","horary","birth-chart","compatibility"];
  function find() {
    searchResults.replaceChildren(...destinations.filter(path=>(word(path)+" "+path).toLowerCase().includes(query.value.trim().toLowerCase()))
      .map(path=>{const row=node("li");row.append(link("/"+path,word(path)));return row;}));
  }
  find();
  query.addEventListener("input",find);
  theme.addEventListener("click",()=>{
    const on=hall.classList.toggle("is-daylight");
    theme.setAttribute("aria-pressed",String(on));
  });
  hall.append(search);
  const explore=link("#flight-deck",t("Fly through the universe ↓","Сансраар нисэх ↓"));
  explore.className="temple-flight";
  const dialog=node("dialog",null,{class:"temple-inspector","aria-labelledby":"world-inspector-title"});
  const dialogTitle=node("h2","",{id:"world-inspector-title"});
  const dialogView=node("div",null,{class:"temple-inspector-view"});
  const dialogAction=link("/moon","");
  dialogAction.className="temple-enter";
  const close=node("button",t("Close","Хаах"),{type:"button",class:"temple-dismiss"});
  const zoomLess=node("button","−",{type:"button","aria-label":t("Zoom out","Холдуулах")});
  const zoomMore=node("button","+",{type:"button","aria-label":t("Zoom in","Томруулах")});
  const toolbar=node("div",null,{class:"temple-inspector-actions"});
  toolbar.append(zoomLess,zoomMore,dialogAction,close);
  dialog.append(dialogTitle,dialogView,toolbar);
  hall.append(scenery,intro,worlds,explore,dialog);
  main.append(hall);

  const stations=[
    ["moon","◐","MOON",t("Explore Lunar Phases","Сарны фаз судлах")],
    ["zodiac","♈","ZODIAC",t("Explore the 12 Signs","12 ордыг судлах")],
    ["tarot","♢","TAROT",t("Explore the Historic Deck","Түүхэн хөзрийг судлах")],
    ["horary","✦","HORARY",t("Ask the Universe","Орчлонгоос асуух")],
  ];
  const signs=[..."♈♉♊♋♌♍♎♏♐♑♒♓"].map(symbol=>({symbol}));
  let inspection, returnFocus;
  close.addEventListener("click",()=>dialog.close());
  zoomLess.addEventListener("click",()=>inspection?.zoomBy(-.12));
  zoomMore.addEventListener("click",()=>inspection?.zoomBy(.12));
  dialog.addEventListener("close",()=>{
    hall.dataset.world="all";
    inspection?.destroy();
    inspection=null;
    returnFocus?.focus({preventScroll:true});
  });
  for(const [kind,symbol,name,summary] of stations) {
    const station=node("article",null,{class:"temple-world", "data-world":kind});
    const preview=node("div",null,{class:"temple-model"});
    const open=node("button",null,{type:"button",class:"temple-select"});
    const labels=node("span");
    labels.append(node("strong",name),node("small",summary));
    open.append(node("span",symbol+"\uFE0E",{"aria-hidden":"true"}),labels,node("span","↗",{"aria-hidden":"true"}));
    station.append(preview,open);
    worlds.append(station);
    const options={...sceneOptions(kind,word(kind)),signs:kind==="zodiac" ? signs : []};
    chamber(preview,{...options,transparent:true,spin:!matchMedia("(pointer:coarse)").matches});
    open.addEventListener("click",()=>{
      returnFocus=open;
      hall.dataset.world=kind;
      dialogTitle.textContent=word(kind);
      dialogAction.href="/"+kind;
      dialogAction.textContent=summary+" ↗";
      dialog.showModal();
      inspection=chamber(dialogView,{...options,transparent:true,spin:true});
    });
  }
}

function universePage() {
  document.body.classList.add("universe-page");
  destinationConsole();
  const section = node("section",null,{class:"cosmos",id:"flight-deck"});
  const canvas = node("canvas",null,{tabindex:"0","aria-label":t(
    "3D universe. Drag or use arrow keys to look around, and WASD to fly.",
    "3D ертөнц. Чирэх эсвэл суман товчоор харж, WASD-аар ниснэ.")});
  const stops = [t("Moon","Сар"),t("Saturn","Санчир"),t("Sun","Нар"),t("Zodiac sphere","Зодиак хүрд"),word("tarot")].map((label) =>
    node("button",label,{type:"button","aria-pressed":"false"}));
  const zoomIn = node("button","+",{type:"button","aria-label":t("Zoom in","Ойртуулах")});
  const zoomOut = node("button","−",{type:"button","aria-label":t("Zoom out","Холдуулах")});
  const reset = node("button",t("Reset view","Харагдац сэргээх"),{type:"button"});
  const controls = node("div",null,{class:"cosmos-buttons","aria-label":t("Explore space","Сансраар аялах")});
  controls.hidden = true;
  const movement = [
    ["←",t("Fly left","Зүүн тийш нисэх")],["→",t("Fly right","Баруун тийш нисэх")],
    ["↑",t("Fly forward","Урагш нисэх")],["↓",t("Fly back","Ухрах")],
  ].map(([symbol,label])=>node("button",symbol,{type:"button","aria-label":label}));
  const destinations = node("div",null,{class:"cosmos-stops",role:"group",
    "aria-label":t("Destinations","Аяллын цэгүүд")});
  for (const [index,button] of stops.entries()) {
    const symbol = node("span",["◐","♄","☉","✧","♢"][index],{"aria-hidden":"true"});
    button.prepend(symbol);
    destinations.append(button);
  }
  const steering = node("div",null,{class:"cosmos-steering",role:"group",
    "aria-label":t("Flight controls","Нислэгийн удирдлага")});
  const boost = node("button",t("Boost","Хурд нэмэх"),{type:"button",class:"flight-boost"});
  boost.hidden = true;
  steering.append(...movement,boost,zoomOut,zoomIn,reset);
  controls.append(destinations,steering);
  const destination = node("a",null,{class:"cosmos-destination"});
  destination.hidden = true;
  const portals = [
    ["/moon",t("Explore lunar phases","Сарны мөчлөг үзэх"),t("Moon","Сар"),t("Follow the lunar cycle and its four quarters.","Сарны мөчлөг болон дөрвөн үндсэн фазыг судлаарай.")],
    ["/horary",t("Open Horary","Хорар нээх"),t("Saturn","Санчир"),t("Cast a chart for the moment of your question.","Асуулт төрсөн цаг мөчөөр Хорарын зураглал гаргаарай.")],
    ["/birth-chart",t("Open birth chart","Төрөхийн зураглал нээх"),t("Sun","Нар"),t("Explore the planetary positions at your birth.","Төрөх үеийн гарагуудын байрлалыг тооцоолоорой.")],
    ["/zodiac",t("Explore the zodiac","Зодиак судлах"),t("The armillary sphere","Армилляр хүрд"),t("Interlocking rings represent the celestial sphere. Explore the twelve signs.","Огтлолцсон цагирагууд тэнгэрийн бөмбөрцгийг дүрсэлнэ. Зурхайн 12 ордыг судлаарай.")],
    ["/tarot",t("Open Tarot","Таро нээх"),t("The Tarot crystal","Тароны талст"),t("Discover the 78-card Rider–Waite–Smith catalogue.","Райдер–Уэйт–Смитийн 78 картын бүртгэлийг үзээрэй.")],
  ];
  const title = node("h2",t("The Universe","Сансрын ертөнц"),{class:"cosmos-title"});
  const note = node("p",t(
    "Explore Tarot, Zodiac, Horary, astronomy and historical esoteric sources.",
    "Таро, Зодиак, Хорар, одон орон ба түүхэн эзотерик мэдлэгийг судлаарай."));
  const primary = link("/horary",t("Ask a Horary question ↗","Хорар асуулт асуух ↗"));
  primary.className = "primary";
  const tools = node("div",null,{class:"cosmos-links"});
  const missionStart = node("button",t("Launch flight ↗","Нислэг эхлүүлэх ↗"),
    {type:"button",class:"primary flight-launch"});
  missionStart.hidden = true;
  tools.append(missionStart,primary);
  const content = node("div",null,{class:"cosmos-content"});
  content.append(title,note,tools);
  const guide = node("p",t("Drag to look · WASD to fly","Чирж эргэн харна · WASD-аар ниснэ"),{class:"flight-guide"});
  guide.hidden = true;
  const arrival = node("div",null,{class:"cosmos-arrival","aria-live":"polite"});
  arrival.hidden = true;
  const objectTitle = node("h2","");
  const objectDescription = node("p","");
  arrival.append(objectTitle,objectDescription,destination);
  const missionExit = node("button",t("End flight","Нислэгээс гарах"),{type:"button"});
  const mission = node("div",null,{class:"flight-hud"});
  mission.hidden = true;
  const objective = node("h2",t("Pass through the rings","Цагирагуудаар нисэж гарна уу"));
  const progress = node("p","",{class:"flight-count"});
  const guidance = node("p","",{class:"flight-course"});
  const time = node("time","");
  const arrow = node("span","↑",{class:"flight-needle","aria-hidden":"true"});
  const compass = node("div",null,{class:"flight-compass"});
  compass.append(arrow);
  const readout = node("div",null,{class:"flight-readout"});
  readout.append(objective,progress,guidance,time,missionExit);
  mission.append(compass,readout);
  section.append(canvas,content,controls,arrival,guide,mission);
  main.append(section);
  const directory = node("section",null,{class:"cosmos-directory"});
  directory.append(node("h2",t("Explore HORARY","HORARY-г судлах")));
  const grid = node("div",null,{class:"cosmos-directory-grid"});
  for (const [path,symbol,heading,description] of [
    ["/tarot","♢",word("tarot"),t("78 cards and historical sources","78 карт ба түүхэн эх сурвалж")],
    ["/zodiac","✧",word("zodiac"),t("The twelve zodiac signs","Зурхайн 12 орд")],
    ["/birth-chart","☉",word("birth-chart"),t("Planets, houses and aspects","Гараг, байшин ба аспект")],
    ["/moon","◐",word("moon"),t("The lunar calendar","Сарны мөчлөгийн хуанли")],
  ]) {
    const item = link(path,"");
    item.append(node("span",symbol,{"aria-hidden":"true"}),node("h3",heading),node("p",description));
    grid.append(item);
  }
  directory.append(grid);
  main.append(directory);
  function fallback() {
    controls.hidden = true;
    mission.hidden = true;
    missionStart.hidden = true;
    section.classList.remove("in-flight");
    guide.hidden = true;
    arrival.hidden = true;
    canvas.removeAttribute("tabindex");
    canvas.setAttribute("aria-hidden","true");
  }
  import("/universe.js").then(({startUniverse}) => startUniverse(canvas,{
    stops,movement,zoomIn,zoomOut,reset,missionStart,missionExit,boost,
    onMission: (count,distance,bearing,seconds,total) => {
      const active = count>=0;
      section.classList.toggle("in-flight",active);
      mission.hidden = !active;
      boost.hidden = !active || count===total;
      if (!active) return;
      const complete = count===total;
      compass.hidden = complete;
      objective.textContent = complete ? t("Flight complete","Нислэг дууслаа")
        : t("Pass through the rings","Цагирагуудаар нисэж гарна уу");
      progress.textContent = String(count).padStart(2,"0")+" / "+String(total).padStart(2,"0");
      const side = bearing<0 ? t("left","зүүн") : t("right","баруун");
      guidance.textContent = complete ? t("All rings reached","Бүх цагирагийг тууллаа")
        : Math.abs(bearing)<12 ? t("Next ring straight ahead","Дараагийн цагираг урагш")
        : t("Turn ","") + Math.abs(bearing)+"° "+side+t("","");
      arrow.style.transform = "rotate("+bearing+"deg)";
      time.textContent = String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");
    },
    onLocation: (index) => {
      stops.forEach((button,i)=>button.setAttribute("aria-pressed",String(i===index)));
      arrival.hidden = index<0;
      destination.hidden = index<0;
      if (index>=0) {
        const [path,action,heading,description] = portals[index];
        objectTitle.textContent = heading;
        objectDescription.textContent = description;
        destination.href=path;
        destination.textContent=action+" ↗";
      }
    },
    ready: () => { controls.hidden = false; guide.hidden = false; missionStart.hidden = false; },fallback,
  })).catch(fallback);
}

document.documentElement.lang = language === MN ? "mn" : "en";
const lang = document.getElementById("lang");
lang.textContent = t("МН","EN");
lang.setAttribute("aria-label",t("Монгол хэл рүү шилжих","Switch to English"));
lang.addEventListener("click",() => {
  localStorage.setItem("horary-lang",language === MN ? "en" : "mn");
  location.reload();
});
const navigation = document.getElementById("navigation");
for (const page of ["universe","zodiac","tarot","birth-chart","compatibility","horary","moon"]) {
  const item = link("/"+page,word(page));
  if (page === route) item.setAttribute("aria-current","page");
  navigation.append(item);
}
document.getElementById("evidence").textContent = t("Sources","Эх сурвалж");
document.title = "HORARY · "+word(route);
if (route === "universe") universePage();
else {
  document.body.classList.add("inner-observatory");
  const title=path[1] ? word(path[1]) : word(route);
  const hero=node("section",null,{class:"chamber-hero cinema-hero","aria-labelledby":"chamber-heading"});
  const heading=node("div",null,{class:"chamber-heading"});
  const descriptions={
    "birth-chart":t("The sky at the moment you were born.","Таны төрсөн мөчид тэнгэр ямар байсныг харна уу."),
    compatibility:t("Explore where two charts meet.","Хоёр хүний тэнгэрийн зураглал хэрхэн огтлолцохыг судлаарай."),
    horary:t("Cast a chart for the moment of a question.","Асуулт төрсөн мөчийн тэнгэрийн зураглалыг тооцоолоорой."),
    moon:t("Follow the lunar cycle through its illuminated phases.","Сарны мөчлөгийг гэрэлтэх фаз бүрээр нь судлаарай."),
    zodiac:t("Wander through the twelve divisions of the ecliptic.","Шар замын арван хоёр ордыг судлаарай."),
  };
  const action=link("#chamber-workspace",route==="zodiac" ? t("Explore the signs ↓","Орднуудаа үзэх ↓") :
    route==="moon" ? t("View the calendar ↓","Хуанли харах ↓") : t("Open the calculator ↓","Тооцоолуур нээх ↓"));
  action.className="cinema-primary";
  heading.append(node("h1",title,{id:"chamber-heading"}),node("p",descriptions[route]),action);
  const visual=node("div",null,{class:"chamber-stage"});
  const scene=chamber(visual,sceneOptions(route,title));
  hero.append(heading,visual);
  const section=node("section",null,{class:"chamber-content",id:"chamber-workspace"});
  main.append(hero,section);
  cinematicStage(hero,scene ? visual : null,{openLabel:t("Inspect in 3D","3D-ээр судлах"),closeLabel:t("Close 3D view","3D харагдацыг хаах")});
  if (route === "moon") moonPage(section,scene);
  else if (route === "zodiac") zodiacPage(section,scene);
  else chartPage(section);
  const sources=node("section",null,{class:"research-desk",id:"research"});
  researchDesk(sources,route,language===MN);
  if(sources.childElementCount) main.append(sources);
}
