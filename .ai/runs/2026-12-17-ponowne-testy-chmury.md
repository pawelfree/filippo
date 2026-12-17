# Ponowne testy chmury

Data: 2026-12-17. Status: zakończono.

Cel: ponowić pełny zestaw testów po usunięciu starych procesów, w tym testy odizolowanej bazy Neon. Specyfikacja: [niezawodne zadania](../specs/2026-12-17-niezawodne-zadania-w-tle.md).

Początkowy błąd DNS wynikał z ograniczenia dostępu sieciowego środowiska uruchomienia. Z dostępem sieciowym 48 testów dotyczących zmienionych procesów przeszło, a następnie pełne `npm test` przeszło: 228 testów, 0 błędów. Pretest wykonał generowanie klienta Prisma i build przeglądarkowy. Testy integracyjne korzystają z odizolowanej testowej bazy, atrap Cloud Tasks i OpenAI. Nie uruchomiono wdrożenia ani testu rzeczywistego GCP.
