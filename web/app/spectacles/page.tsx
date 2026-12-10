import type { Metadata } from "next";
import ShowTable from "@/components/ShowTable";
import { PageHead } from "@/components/blocks";
import { shows, venues } from "@/lib/data";

export const metadata: Metadata = { title: "Spectacles" };

export default function ShowsPage() {
  return (
    <>
      <PageHead
        title="Tous les spectacles à venir"
        lede="Cherchez un artiste, filtrez par salle ou par genre. Le libellé d’origine de chaque salle reste affiché à côté du genre commun, avec le niveau de confiance du classement."
      />
      <ShowTable shows={shows} venues={venues} />
    </>
  );
}
