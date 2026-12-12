# Poprawność ściągnięć w ćwiczeniach cloze

Status: implemented
Implemented: 2026-12-12 — testy przeszły, aplikacja działa lokalnie i ponownie zwalidowała zapisane ćwiczenia.
Created: 2026-12-12

## Problem
Złożenie poprawnej odpowiedzi z widocznym tekstem może dać błędne włoskie połączenie przyimka z rodzajnikiem, a polskie zdanie może odbiegać znaczeniem od włoskiego.

## Zamierzone zachowanie
Generator składa i sprawdza każdą odpowiedź w całym kontekście, zwłaszcza na granicach luk, i porównuje treść i uczestników z polskim tłumaczeniem. Aplikacja odrzuca oczywiste przypadki rozdzielonych przyimków i rodzajników wymagających ściągnięcia; nie zmienia automatycznie zapisanej treści i unika reguł obejmujących opcjonalne ściągnięcia. Bieżące zapisane ćwiczenia podlegają ponownej walidacji. Kontrola programowa nie jest pełnym sprawdzaniem gramatyki ani znaczenia.

## Kryteria
- [x] Zasady lokalnego skilla i instrukcje generatora aplikacji wymagają kontroli złożonego zdania i znaczenia tłumaczenia.
- [x] Walidacja wykrywa obowiązkowe ściągnięcia w pełnym zdaniu i na granicach fragmentów, zachowując poprawne wyrażenia.
- [x] Rewizja walidacji wymusza sprawdzenie dotychczasowych zadań i nie powoduje przedwczesnego generowania dla oczekujących na walidację.
- [x] Testy sprawdzają poprawne i błędne zdania, integrację z generatorem i ponowną walidację; aplikacja działa po lokalnym wdrożeniu.

## Pytania
Brak.
