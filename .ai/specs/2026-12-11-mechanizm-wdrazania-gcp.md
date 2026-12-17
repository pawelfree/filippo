# Mechanizm wdrażania do GCP

- Status: active
- Utworzono: 2026-12-11

## Problem
Filippo nie ma powtarzalnego mechanizmu budowania i wdrażania do GCP. Aplikacja używa Neon, wymaga sekretów i nie może uruchamiać migracji przy każdym starcie instancji.

## Oczekiwane działanie
Push do gałęzi main uruchamia proces, który sprawdza kod i buduje wersjonowany obraz, wykonuje migracje i wdraża wybraną usługę Cloud Run z wymuszonym uwierzytelnieniem. Testy używają wyłącznie izolowanej gałęzi Neon. Nazwa usługi i środowisko są konfigurowalne, bez obowiązkowego stagingu.

## Zakres
Konfiguracja GitHub Actions i wdrożenia do Cloud Run, uruchomienie migracji niezależnie od aplikacji, bezpieczne przekazanie sekretów, dokumentacja konfiguracji GCP oraz odpowiednie weryfikacje. Dostosowanie zadań w tle jest osobnym etapem; nie jest to wdrożenie produkcyjne.

## Kryteria akceptacji
- [x] Konfiguracja uruchamia GitHub Actions po pushu do main, wykonuje testy bez uwierzytelnienia do GCP i wywołuje wdrożenie tylko po ich powodzeniu; testy są izolowane od bazy aplikacji.
- [x] Konfiguracja GCP nie wymaga danych dostępowych testowej bazy; testy i migracja sprawdzają host w GitHub Actions.
- [x] Bezpośredni adres migracyjny pochodzi z GitHub Secrets i nie jest wymagany w GCP.
- [x] Migracje wykonuje GitHub Actions po testach i zbudowaniu obrazu; obraz aplikacji nie uruchamia ich przy starcie.
- [x] Test, budowa obrazu, migracja i wdrożenie są osobnymi zadaniami w tej kolejności; ponowienie późniejszych zadań używa dokładnie identyfikatora obrazu z budowy.
- [x] Konfiguracja GitHub Actions buduje i publikuje obraz oraz wdraża go bez Cloud Build i bucketa źródeł; rzeczywiste uruchomienie pozostaje do sprawdzenia.
- [x] Obraz jest wersjonowany, a sekrety nie są umieszczane w kodzie.
- [ ] Uzgodniono sposób zabezpieczenia usługi; istniejący skrypt wymusza IAP, którego użytkownik nie wskazał jako wymaganego.
- [x] Opisano konfigurację, wymagane uprawnienia, uruchomienie, weryfikację i ograniczenia.
- [x] Przeprowadzono dostępne testy; brak dostępu do GCP lub niewdrożone elementy są jawne.
- [ ] Zweryfikowano rzeczywiste budowanie, migrację, wdrożenie i dostęp IAP w skonfigurowanym projekcie GCP.

## Otwarte pytania
Identyfikator projektu GCP, tożsamość Workload Identity Federation i konta usług muszą być skonfigurowane przed wdrożeniem. Sposób dostępu do usługi wymaga decyzji użytkownika; obecny skrypt zawiera IAP, ale użytkownik go nie wymagał.

[Dziennik](../runs/2026-12-11-mechanizm-wdrazania-gcp.md).
