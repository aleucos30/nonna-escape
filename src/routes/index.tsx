import { createFileRoute } from "@tanstack/react-router";
import { HorrorGame } from "@/components/HorrorGame";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Fuggi dalla Nonna Italiana — Meme Horror PS1 da Mobile" },
      { name: "description", content: "Horror comico mobile in stile PS1: trova la chiave, nasconditi nell'armadio, chiudi le porte e scappa dalla Nonna prima che ti sgridi." },
      { property: "og:title", content: "Fuggi dalla Nonna Italiana" },
      { property: "og:description", content: "Meme horror PS1 in prima persona. Nasconditi, sbatti le porte, scappa dalla Nonna." },
    ],
    links: [
      { rel: "canonical", href: "/" },
    ],
  }),
  component: Index,
});

function Index() {
  return <HorrorGame />;
}
