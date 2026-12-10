import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Mot de passe commun pour la version en ligne (variable SITE_PASSWORD sur Vercel).
// En local, sans variable, le site reste ouvert.
export function proxy(request: NextRequest) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return NextResponse.next();

  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const given = decoded.slice(decoded.indexOf(":") + 1);
    if (given === password) return NextResponse.next();
  }
  return new NextResponse("Accès réservé au groupe du projet.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Veille concurrentielle", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
