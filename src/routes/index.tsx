import { createFileRoute } from "@tanstack/react-router";

import { CricketGame } from "../game/ui/CricketGame";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "মাঠের লড়াই — 3D ক্রিকেট" },
      {
        name: "description",
        content: "ব্রাউজারেই খেলুন 3D ক্রিকেট—সময় বুঝে শট মারুন, রান তুলুন, ইনিংস জিতুন।",
      },
      { property: "og:title", content: "মাঠের লড়াই — 3D ক্রিকেট" },
      {
        property: "og:description",
        content: "ব্রাউজারেই খেলুন 3D ক্রিকেট—সময় বুঝে শট মারুন, রান তুলুন, ইনিংস জিতুন।",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CricketGame,
});