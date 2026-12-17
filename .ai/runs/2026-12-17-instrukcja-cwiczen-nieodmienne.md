# Instrukcja generowania ćwiczeń dla trudnych znaczeń

- Data: 2026-12-17
- Status: zakończony
- Cel: doprecyzować instrukcję generatora dla słów i wyrażeń o ograniczonej odmianie.
- Powiązanie: [generowanie ćwiczeń w tle](../specs/implemented/2026-12-09-generowanie-cwiczen-w-tle.md).
- Ustalenie: obowiązujący format wymaga celu gramatycznego, a aplikacja zapisuje obserwację tego celu niezależnie od listy obserwacji w odpowiedzi. Sama instrukcja nie może bezpiecznie uruchomić ćwiczeń wyłącznie słownikowych.
- Działanie: doprecyzowano instrukcję skilla i reguły: brak odmiany nie jest automatycznie powodem odrzucenia; nie wolno wymyślać celu gramatycznego ani tworzyć nienaturalnych form.
- Kontrole: siedem testów formatu ćwiczeń, wejścia i konfiguracji modeli przeszło; nie wysłano rzeczywistego żądania do OpenAI.
- Ograniczenia: ćwiczenia wyłącznie słownikowe nadal nie są obsługiwane przez kontrakt i zapis odpowiedzi; dla takich przypadków instrukcja nadal wymaga zgłoszenia błędu.
- Wynik: instrukcję zmieniono lokalnie, bez wdrażania do GCP i bez zmian w aplikacji.
