# Odpytywanie wyniku generowania znaczeń

- Data: 2026-12-17
- Status: zakończony
- Cel: wydłużyć odstęp sprawdzania wyniku OpenAI do 20 sekund.
- Specyfikacja: [generowanie znaczeń w tle OpenAI](../specs/implemented/2026-12-17-generowanie-znaczen-openai-background.md).
- Działanie: zmieniono odstęp kolejnego odczytu odpowiedzi OpenAI z 5 na 20 sekund.
- Kontrola: oba testy generowania w tle przeszły na odizolowanej gałęzi Neon; test sprawdza termin kolejnej próby i wznowienie.
- Wynik: zmiana pozostaje lokalna, razem z wcześniejszą implementacją generowania w tle; nie wdrażano jej do GCP.
- Nierozwiązane problemy: brak.
