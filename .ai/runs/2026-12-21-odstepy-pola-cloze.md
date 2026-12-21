# Odstępy pola odpowiedzi cloze

- Data: 2026-12-21
- Status: zakończony
- Cel: ograniczyć puste miejsce w polu, wokół pola i przed ikoną kopiowania wyrażenia.
- Powiązanie: [ocenianie cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md), [mobilne pole](2026-12-21-mobilne-pole-cloze.md).
- Ustalenie: zawyżona wysokość wiersza zdania przechodziła do pola, wspólny styl formularza zwiększał padding, a otoczka pola i przycisk kopiowania miały marginesy.
- Zmiana: zmniejszono wysokość wiersza i padding, usunięto margines otoczki i początkowy odstęp ikony, skrócono odstęp pod zdaniem i ukryto pusty komunikat kopiowania. Zachowano ograniczenie szerokości i synchronizację przewijania.
- Kontrole: `npm run build:browser` oraz 51 testów cloze, ciemnego motywu i GOV.UK — poprawnie. W Chrome przy szerokości 400 px sprawdzono wpisywanie, przepisywanie i ekran oceny z ikoną; użyto lokalnych danych testowych.
- Ograniczenia: nie sprawdzono na fizycznym iPhonie.
- Wynik: odstępy są mniejsze; zapis i ocenianie pozostają bez zmian.
