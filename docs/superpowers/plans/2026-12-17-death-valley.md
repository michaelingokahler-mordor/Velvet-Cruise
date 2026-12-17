# Death Valley · Umsetzung und Nachprüfung

Die Etappe behält Straße, Steigungen, Zeitvorgaben, Verkehrsregeln und Abendlicht. Der zugrunde liegende Prüfstand ist 423375c. Alle Entfernungen zählen ab dem Beginn der eigenen Straße. Die Position der Gabelung ist der Bezugspunkt für die beiden Ausfahrten.

- [x] `npm run qa:valley` prüft die Sichtachse beider Vorwegweiser, Abstände und Trefferbreiten sowie alle neun neuen Motive in Classic und Plus.
- [x] Hinter der Felsdurchfahrt öffnet sich die Salzpfanne. Die Pumpstation, der Mineneingang und die Ölpumpe stehen auf eigenen Flächen. Drei Felsformationen sitzen mit eingegrabener Unterkante auf dem Hang.
- [x] Die Anfahrt aus Painted Desert und beide Ausfahrten stehen vor der Wahl fest. Die Werkstatt gehört an die Stadtzufahrt, die Erzverladung an den Weg nach Gold Rush Town.
- [x] Der rostige Abschleppwagen mit dem roten Cabrio und der blinkenden Warnleuchte steht rechts bei +2680. Classic und Plus verwenden dieselbe Geometrie.
- [x] Typprüfung, Produktionsbuild und Nachladetest über 16 Routen bestanden. Die Hauptfahrt und die zweite Ausfahrt sind mit identischem Fahrzustand aufgezeichnet. Am Schluss läuft die Vorbeifahrt am Gespann in Viertelgeschwindigkeit.

Für den Kollisionsvergleich wurden in Plus die früheren Fehlkontakte bei +237 und +802 nachgefahren. Beide Manöver bleiben jetzt frei. Weitere 1.440 Randproben an 240 Hindernissen zeigten durchgängig sichtbare Objekte. In 19 dieser Einzelbilder lagen die nächsten Pixelzentren noch ein bis sechs Pixel auseinander. Das Spiel prüft bis zu fünf Segmente voraus.
