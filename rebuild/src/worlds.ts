export const worlds = {
  hall: { label: "Ажиглалтын ордон", accent: "#e5bc79", detail: "Тэнгэрийн дөрвөн ертөнцөөс сонгоорой." },
  moon: { label: "Сар", accent: "#a4bdff", detail: "Сарны мөчлөг, гэрэлтсэн хувь, шинэ болон тэргэл сар тохиох цаг." },
  zodiac: { label: "Зурхайн 12 орд", accent: "#efd191", detail: "Шар замын 12 орд, тэдгээрийн махбод болон уламжлалт захирагч гараг." },
  tarot: { label: "Таро", accent: "#c5a2ef", detail: "Райдер–Уэйт–Смитийн түүхэн багц ба дэлгэлт." },
  horary: { label: "Хорарын зурхай", accent: "#96dec4", detail: "Асуулт тавьсан цаг, байршлаар тэнгэрийн зураглал тооцоолж, уламжлалт аргаар тайлна." },
} as const;
export type World = keyof typeof worlds;
export const destinations = ["moon", "zodiac", "tarot", "horary"] as const;
export type Quality = "performance" | "balanced" | "cinematic";
