import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./theme.css";

export const metadata: Metadata = {
  title: "HORARY — The Grand Celestial Observatory",
  description: "Сар, Зодиак, Таро, Хорарын интерактив ажиглалтын ордон.",
};

export default function Layout({children}: {children: ReactNode}) {
  return <html lang="mn"><body>{children}</body></html>;
}
