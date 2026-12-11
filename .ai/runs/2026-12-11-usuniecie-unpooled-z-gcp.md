# Usunięcie adresu migracyjnego z GCP

- Data: 2026-12-11
- Status: zakończony
- Cel: migracje odczytują adres unpooled z GitHub Secrets; GCP nie wymaga tego adresu.
- Specyfikacja: [mechanizm wdrażania](../specs/2026-12-11-mechanizm-wdrazania-gcp.md).
- Zmiany: Cloud Build i Cloud Run nie otrzymują sekretu migracyjnego; GitHub Actions pobiera go z własnych sekretów. Cloud Build porównuje skrót celu migracji z adresem aplikacji bez przekazywania hasła. IAP pozostaje bez zmian.
- Kontrole: 8 testów konfiguracji i migracji przeszło; `npm run build` oraz `git diff --check` zakończyły się poprawnie. Klient Prisma bez `DATABASE_URL_UNPOOLED` doszedł do próby połączenia z nieistniejącym adresem (P1001), bez błędu braku zmiennej.
- Ograniczenia: rzeczywistego wdrożenia w GCP nie uruchomiono; porównanie celu aplikacji z celem migracji następuje po migracji. Zmiany są lokalne.
- Wynik: konfiguracja GCP nie wymaga adresu unpooled; wcześniej utworzonego sekretu w GCP nie usuwano.
