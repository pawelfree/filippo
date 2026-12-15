# Mobilne przyciski oceny

Data: 2026-12-15
Status: w toku

Cel: uprościć ekran nauki na telefonie i utrzymać przyciski oceny na górze ekranu podczas przewijania. Bez osobnej specyfikacji dla zmiany prezentacji.

Działania: dodano przyklejony mobilny pasek ocen, zsynchronizowany z ocenami i ograniczeniami właściwymi dla wyniku; zastąpiono przyklejone liczniki układem dwóch kolumn. Widok komputera zachowuje dotychczasowe przyciski.

Kontrole: kompilacja, 42 testy ekranu (w tym wybór mobilnej oceny) i obie kontrole GOV.UK przeszły. Obraz Dockera przebudowano i kontener uruchomiono ponownie. Nie udało się wizualnie zweryfikować przewijania, ponieważ usługa przeglądarki jest niedostępna.

Status: zakończono; do weryfikacji na telefonie pozostaje zachowanie paska podczas przewijania.
