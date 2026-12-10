import type { Metadata } from "next";
import { PageHead } from "@/components/blocks";

export const metadata: Metadata = { title: "Méthode" };

const FILL_METHODS = [
  { m: "Statut affiché", src: "« Complet », « Dernières places », « Disponible »", calc: "Complet : 95–100 % · Dernières places : 80–95 % · Disponible : 0–80 %", note: "Seuils choisis par l’équipe, à valider avec La Seine Musicale" },
  { m: "Catégories épuisées", src: "Tarifs grisés (Philharmonie)", calc: "Borne basse : part des catégories épuisées ; borne haute : 80 % si la salle affiche « disponible », sinon 100 %", note: "Fourchette large : une catégorie peut compter 50 ou 800 places" },
  { m: "Plan de salle (relevé manuel)", src: "Plan de salle Ticketmaster, ouvert à la main une fois par semaine (Accor Arena, Dôme)", calc: "Borne haute : 1 − places libres / places visibles ; borne basse : 10 points de moins", note: "La plus précise. Une place indisponible n’est pas forcément vendue (invitations, places bloquées)" },
  { m: "Non visible", src: "Aucune information publique", calc: "Pas de chiffre", note: "Dates non relevées à la main à l’Accor Arena et au Dôme ; Champs-Élysées hors statut affiché" },
];

export default function MethodPage() {
  return (
    <>
      <PageHead
        title="Comment ces chiffres sont obtenus"
        lede="Chaque chiffre du tableau de bord indique sa méthode. Voici les règles de collecte, les définitions des indicateurs et l’usage qui est fait de l’IA."
      />

      <div className="method">
        <div className="panel">
          <h3>Collecte</h3>
          <p>Un robot identifié (« SceneArmonieBot ») lit les pages publiques des salles, au plus une page ou une action toutes les 3 secondes, en respectant robots.txt.</p>
          <p>Aucune connexion, file d’attente ou protection anti-robot n’est contournée. Les bandeaux cookies sont refusés. Chaque page lue est archivée.</p>
          <p>Relevé automatique chaque jour à 6h30 ; l’historique n’est jamais écrasé.</p>
        </div>
        <div className="panel">
          <h3>Prix</h3>
          <p>Grille complète quand elle est publiée (Dôme, Champs-Élysées, Philharmonie), sinon le prix « à partir de » (Accor Arena).</p>
          <p>Les comparaisons utilisent des médianes, plus robustes que des moyennes face aux galas. Places gratuites exclues des minimums.</p>
        </div>
        <div className="panel">
          <h3>Genres et IA</h3>
          <p>Des règles par salle ramènent chaque libellé aux 23 genres de La Seine Musicale. L’IA (Claude, d’Anthropic) ne classe que les cas restés ambigus.</p>
          <p>Chaque classement par l’IA est signalé, justifié, accompagné d’une certitude, et doit être vérifié par l’équipe.</p>
        </div>
      </div>

      <section className="block" aria-labelledby="jauge">
        <div className="block-head"><div>
          <h2 id="jauge">Jauge : la capacité selon la configuration</h2>
          <p className="lede">Une même salle n’a pas une jauge fixe : la Grande Seine compte 4 000 places assises mais jusqu’à 6 000 avec une fosse debout.</p>
        </div></div>
        <div className="method">
          <div className="panel">
            <h3>Référentiel</h3>
            <p>Capacité de chaque salle dans chaque configuration (assis, avec fosse), à partir des fiches publiques des salles. Chaque chiffre garde sa source (page Salles).</p>
          </div>
          <div className="panel">
            <h3>Configuration déduite du genre</h3>
            <p>La configuration d’un spectacle n’est pas publiée. Pop, rap, électro, metal, K-pop : avec fosse. Classique, opéra, danse, humour, famille : assis. Variété : les deux, d’où une fourchette plus large.</p>
          </div>
          <div className="panel">
            <h3>Spectateurs estimés</h3>
            <p>Remplissage × jauge, en combinant les bornes : borne basse × jauge basse, borne haute × jauge haute. Toujours une fourchette, arrondie à 50 près.</p>
          </div>
        </div>
      </section>

      <section className="block" aria-labelledby="fill">
        <div className="block-head"><div>
          <h2 id="fill">Remplissage : une fourchette, jamais un chiffre seul</h2>
          <p className="lede">Le remplissage visible en ligne n’est qu’une estimation : invitations, places bloquées par la production et ventes au guichet n’apparaissent pas.</p>
        </div></div>
        <div className="tablewrap">
          <table className="shows">
            <thead><tr><th>Méthode</th><th>Source</th><th>Calcul</th><th>Limite</th></tr></thead>
            <tbody>
              {FILL_METHODS.map((r) => (
                <tr key={r.m}><td className="t-title">{r.m}</td><td>{r.src}</td><td>{r.calc}</td><td className="t-sub">{r.note}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block" aria-labelledby="limits">
        <div className="block-head"><div><h2 id="limits">Limites connues</h2></div></div>
        <div className="panel">
          <ul className="plain">
            <li>Le remplissage n’est mesurable qu’à la Philharmonie ; ailleurs, il est affiché « non visible ».</li>
            <li>L’Accor Arena ne publie que le prix d’entrée, qui monte quand les places bon marché sont vendues.</li>
            <li>La jauge vient d’un référentiel public, avec une configuration déduite du genre : la scène réellement installée peut la réduire. Les petites salles sans capacité publiée n’ont pas de jauge.</li>
            <li>Le relevé manuel du plan de salle ne couvre que 10 dates par semaine, choisies par priorité.</li>
            <li>Les mentions légales de l’Accor Arena et de la Philharmonie protègent leurs contenus : l’usage reste une analyse interne, à confirmer avant toute mise en production.</li>
          </ul>
        </div>
      </section>
    </>
  );
}
