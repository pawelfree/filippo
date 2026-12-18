# Odświeżanie gestem w aplikacji iOS

Data: 2026-12-18
Status: zakończono, kontrola na iPhonie otwarta

Cel: umożliwić odświeżenie gestem przeciągnięcia w dół w aplikacji uruchomionej z ekranu początkowego iOS, bez dublowania gestu w Androidzie i Safari.

Dodano gest aktywny tylko dla navigator.standalone, komunikat o gotowości oraz ochronę przed odświeżeniem podczas przewijania, interakcji z kontrolkami i w oknach dialogowych. Próg wymaga celowego przeciągnięcia i puszczenia. Przywraca stronę przez zwykłe przeładowanie.

Kompilacja przeglądarki, dwa testy gestu oraz dwa testy design systemu przeszły. Dostęp do przeglądarki był niedostępny; rzeczywisty gest i wygląd na iPhonie nie zostały sprawdzone.
