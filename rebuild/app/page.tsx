"use client";

import dynamic from "next/dynamic";

const Observatory = dynamic(() => import("../src/main"), {
  ssr: false,
  loading: () => <p role="status" className="mx-auto max-w-xl p-8 text-center">Ажиглалтын ордон ачаалж байна…</p>,
});

export default function Page() {
  return <Observatory/>;
}
