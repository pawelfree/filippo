# Podłączenie GOV.UK Frontend

Date: 2026-12-09  
Status: completed

- Cel: podłączyć bibliotekę GOV.UK Frontend do Filippo, konfigurując własną identyfikację i proces budowania.
- Specyfikacja: brak osobnej; zakres wynika z bezpośredniej prośby użytkownika.
- Działania: zainstalowano GOV.UK Frontend 6.6.0 i Sass, dodano konfigurację z własnym fontem i kolorem Filippo, kompilację i inicjalizację JavaScriptu, podłączenie zasobów do stron oraz wyłączenia kolidujących starych reguł CSS. Istniejące ekrany nie zostały przebudowane.
- Kontrole: `npm run build` przechodzi; pełne `npm test` 48/48, w tym test rzeczywistego serwowania CSS i JavaScriptu oraz podłączenia na stronach. CSS nie zawiera fontu GDS Transport.
- Decyzje: komponenty można wdrażać stopniowo; własne ustawienia są w `src/styles/govuk.scss`. JavaScript i CSS są generowane do `dist/browser`.
- Nierozstrzygnięte: `npm audit --omit=dev` zgłasza sześć luk wysokiej wagi w istniejących zależnościach NestJS/Prisma; nie wskazuje nowo dodanego GOV.UK Frontend ani Sass. Nie zmieniano wersji tych bibliotek w ramach instalacji.
- Wynik: biblioteka podłączona, bez commita.
