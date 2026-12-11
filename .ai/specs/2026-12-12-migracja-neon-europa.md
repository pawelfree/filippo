# Migracja bazy Neon do Europy

- Status: active
- Utworzono: 2026-12-12

## Problem
Lokalna aplikacja łączy się z bazą Neon w USA, co zwiększa opóźnienie kolejnych operacji nauki.

## Oczekiwane działanie
Baza aplikacji działa w regionie europejskim Neon, zachowując wszystkie dane, schemat, historię nauki i bezpieczną możliwość sprawdzenia migracji.

## Zakres
Utworzenie i sprawdzenie projektu oraz testowej gałęzi w Europie, przeniesienie spójnej migawki, kontrola danych i przełączenie rzeczywistych konfiguracji lokalnych i używanych wdrożeń w granicach dostępnych uprawnień.

## Kryteria akceptacji
- [ ] Docelowy projekt znajduje się w regionie Frankfurt, a testy korzystają z odrębnej gałęzi.
- [ ] Przed ostatecznym kopiowaniem zatrzymano wszystkie źródła zapisu lub zweryfikowano, że nie istnieją.
- [ ] Schemat, migracje i dane źródłowe są zgodne z nową bazą; sprawdzono zapis nauki na odizolowanej gałęzi testowej.
- [ ] Lokalne i faktycznie używane konfiguracje aplikacji, migracji i testów wskazują właściwe bazy.
- [ ] Po przełączeniu zmierzono działanie i pozostawiono zweryfikowany punkt powrotu.

## Otwarte kwestie
- Dostępność uprawnień do konfiguracji chmurowej i możliwość bezpiecznego zatrzymania wszystkich źródeł zapisu.

Powiązane: [dziennik migracji](../runs/2026-12-12-migracja-neon-frankfurt.md), [pierwotna migracja Neon](implemented/2026-12-11-neon-postgresql.md).
