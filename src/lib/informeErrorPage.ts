import type { Locale } from "./i18n";

export type InformeErrorKind = "invalid" | "unavailable";

const COPY: Record<
  Locale,
  Record<InformeErrorKind, { title: string; body: string; action: string }>
> = {
  es: {
    invalid: {
      title: "Este informe ya no está disponible",
      body: "El enlace no es válido o ya expiró. Pide a tu coach uno nuevo si todavía necesitas verlo.",
      action: "Ir a armatus.space",
    },
    unavailable: {
      title: "No pudimos abrir el informe",
      body: "El informe no está disponible ahora. Inténtalo de nuevo en un momento.",
      action: "Ir a armatus.space",
    },
  },
  en: {
    invalid: {
      title: "This report is no longer available",
      body: "The link is invalid or has expired. Ask your coach for a new one if you still need to see it.",
      action: "Go to armatus.space",
    },
    unavailable: {
      title: "We could not open this report",
      body: "The report is unavailable right now. Try again in a moment.",
      action: "Go to armatus.space",
    },
  },
};

export function informeLocale(req: Request): Locale {
  const url = new URL(req.url);
  const query = url.searchParams.get("lang");
  if (query === "en" || query === "es") return query;
  const header = req.headers.get("accept-language") || "";
  return /^en\b/i.test(header) ? "en" : "es";
}

export function informeErrorHtml(locale: Locale, kind: InformeErrorKind): string {
  const copy = COPY[locale][kind];
  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta name="robots" content="noindex, nofollow"/>
  <title>${copy.title} · ARMATUS</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 32px 20px;
      background: #09090B;
      color: #fff;
      font-family: Outfit, "Segoe UI", sans-serif;
    }
    main {
      width: min(440px, 100%);
      padding: 28px 24px;
      border: 1px solid #38383a;
      border-radius: 24px;
      background: #0D0D10;
      text-align: center;
    }
    .kicker {
      margin: 0 0 10px;
      color: #FF6B35;
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.18em;
      text-transform: uppercase;
    }
    h1 {
      margin: 0;
      font-size: clamp(1.6rem, 5vw, 2.1rem);
      line-height: 1.1;
      letter-spacing: 0.02em;
    }
    p { margin: 14px 0 0; color: #8e8e93; line-height: 1.5; }
    a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      margin-top: 22px;
      padding: 12px 22px;
      border-radius: 999px;
      background: #FF6B35;
      color: #fff;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-decoration: none;
      text-transform: uppercase;
    }
  </style>
</head>
<body>
  <main>
    <p class="kicker">ARMATUS Coach Studio</p>
    <h1>${copy.title}</h1>
    <p>${copy.body}</p>
    <a href="https://www.armatus.space">${copy.action}</a>
  </main>
</body>
</html>`;
}

export function informeErrorResponse(
  req: Request,
  kind: InformeErrorKind,
  status: number,
  headers: HeadersInit,
): Response {
  return new Response(informeErrorHtml(informeLocale(req), kind), {
    status,
    headers: {
      ...headers,
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}
