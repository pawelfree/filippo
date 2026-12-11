# Diagnoza dwóch paczek ćwiczeń

Data: 2026-12-10
Status: zakończono
Cel: wyjaśnić dwa błędy generowania całych paczek ćwiczeń.
Działania: odczytano stan bazy oraz istniejące odpowiedzi OpenAI za pomocą działającego kontenera, bez generowania i bez zapisywania treści odpowiedzi.
Wynik: nowsza odpowiedź miała 12 pozycji dla 10 identyfikatorów; dwie pozycje powtarzały znaczenia. Starsza zawierała pusty fragment tekstu w jednym z ćwiczeń, niezgodny ze schematem walidacji aplikacji. Obie paczki zostały odrzucone w całości przed zapisem. Kod aplikacji i baza nie były modyfikowane.
