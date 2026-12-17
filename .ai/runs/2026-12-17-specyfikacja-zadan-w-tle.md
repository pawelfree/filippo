# Specyfikacja niezawodnych zadań w tle

Data: 2026-12-17
Status: zakończony
Cel: przygotować szczegółową specyfikację oddzielnego workera Cloud Run, Cloud Tasks i odzyskiwania zadań.
Specyfikacja: [niezawodne zadania w tle](../specs/2026-12-17-niezawodne-zadania-w-tle.md).
Działania: przeanalizowano obecne workery, model zdjęć, zasady wdrożenia oraz dokumentację Cloud Tasks, Cloud Run i OpenAI. Opisano outbox, dzierżawy, odzyskiwanie, tryb lokalny, bezpieczeństwo, koszty, migrację, rollback i plan testów. Uzgodniono błąd zdjęcia bez prośby o ponowne wgranie; powiązano istniejącą specyfikację zdjęć. Niezależny przegląd zakresu potwierdził spójność jednej specyfikacji i etapowego wdrożenia.
Kontrole: weryfikacja dokumentacji dostawców i spójności opisanych kontraktów; testów aplikacji nie uruchamiano, ponieważ nie zmieniano kodu. Dodano interaktywny graf modelu.
Decyzje i ograniczenia: OpenAI tymczasowo przechowuje treść i wynik zadań background również przy store=false; aplikacja nie zapisuje zdjęcia. Nie gwarantuje się jednokrotnego zewnętrznego wywołania przy niejednoznacznej awarii. Szczegóły limitów i zachowanie dostawcy należy zweryfikować podczas implementacji.
Wynik: szczegółowa aktywna specyfikacja gotowa do implementacji; żadne zasoby GCP nie zostały utworzone.
