import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import Nav from "@/components/Nav";
import { data, fmtLong, lastRun } from "@/lib/data";
import "./globals.css";

const sans = Schibsted_Grotesk({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: { default: "Veille concurrentielle · La Seine Musicale", template: "%s · Veille La Seine Musicale" },
  description: "Programmation, prix et remplissage des salles concurrentes, relevés automatiquement.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const n = data.collection_days.length;
  return (
    <html lang="fr" className={sans.variable}>
      <body>
        <a href="#contenu" className="skip">Aller au contenu</a>
        <div className="app">
          <Nav runDate={fmtLong(lastRun)} runDays={n} />
          <div className="app-main">
            <main id="contenu" className="wrap">{children}</main>
            <footer className="wrap">
              Sources : sites publics des salles, relevés par un robot identifié. Informations du Dôme de Paris © Le Dôme de Paris.
              Projet M2 Data &amp; Customer Experience.
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}
