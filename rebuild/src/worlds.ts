export const worlds = {
  hall: { label: "Ажиглалтын ордон", accent: "#e5bc79", detail: "Тэнгэрийн дөрвөн ертөнцөөс сонгоорой." },
  moon: { label: "Сар", accent: "#a4bdff", detail: "Сарны мөчлөг, гэрэлтэлт, фазын огноо." },
  zodiac: { label: "Зодиак", accent: "#efd191", detail: "Тропик шар замын 12 орд, уламжлалт захирагч гараг." },
  tarot: { label: "Таро", accent: "#c5a2ef", detail: "Райдер–Уэйт–Смитийн түүхэн багц ба дэлгэлт." },
  horary: { label: "Хорар", accent: "#96dec4", detail: "Асуулт төрсөн цаг, байршлаар тэнгэрийн зураглал гаргах." },
} as const;
export type World = keyof typeof worlds;
export const destinations = ["moon", "zodiac", "tarot", "horary"] as const;
export type Quality = "performance" | "balanced" | "cinematic";
