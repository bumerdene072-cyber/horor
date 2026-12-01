const signs: Record<string,string> = {
  aries:"Хонь", taurus:"Үхэр", gemini:"Ихэр", cancer:"Мэлхий", leo:"Арслан", virgo:"Охин",
  libra:"Жинлүүр", scorpio:"Хилэнц", sagittarius:"Нум", capricorn:"Матар", aquarius:"Хумх", pisces:"Загас",
};
const planets: Record<string,string> = {
  Sun:"Нар", Moon:"Сар", Mercury:"Буд", Venus:"Сугар", Mars:"Ангараг", Jupiter:"Бархасбадь",
  Saturn:"Санчир", Uranus:"Тэнгэрийн ван", Neptune:"Далайн ван", Pluto:"Дэлхийн ван",
};
const terms:Record<string,string>={
  fire:"Гал", earth:"Шороо", air:"Агаар", water:"Ус", cardinal:"Идэвхтэй", fixed:"Тогтвортой", mutable:"Хувьсамтгай",
  conjunction:"Нийлэмж", sextile:"Секстиль", square:"Квадрат", trine:"Тригон", opposition:"Эсрэгцэл",
  applying:"ойртож буй", separating:"холдож буй", exact:"яг таарсан",
};
export const signName=(id:string)=>signs[id]??id;
export const planetName=(id:string)=>planets[id]??id;
export const astroTerm=(id:string)=>terms[id]??id;
export const topics=[
  ["general","Ерөнхий"],["career","Ажил, мэргэжил"],["relationship","Харилцаа"],
  ["money","Хувийн санхүү"],["property","Орон байр, үл хөдлөх"],["travel","Холын аялал"],["education","Боловсрол"],
];
