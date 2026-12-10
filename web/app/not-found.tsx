import Link from "next/link";

export default function NotFound() {
  return (
    <section className="page-head">
      <h1>Page introuvable</h1>
      <p>Ce spectacle n’est peut-être plus à l’affiche : il disparaît du tableau de bord une fois sa dernière date passée.</p>
      <p><Link href="/spectacles" className="btn">Voir les spectacles à venir</Link></p>
    </section>
  );
}
