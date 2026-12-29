# Lesen lernen auf dem Reiterhof 🐴

Ein Frontend-only-Spiel (Angular 22) für Vorschulkinder zum Trainieren der
**phonologischen Bewusstsein** im Stil von *Bibi & Tina* (Reiterhof, Pferde,
Pink & Türkis). Läuft auf dem iPad und im Desktop-Browser, ganz ohne Server.

## Spiele

1. **Wortsuche** – Ein Wort wird groß angezeigt, das Kind sucht und tippt es
   auf dem Wimmelbild an. (Worterkennung & Wortbild-Zuordnung)
2. **Bildausschnitt** – Ein vergrößerter Ausschnitt des Bildes wird gezeigt,
   das Kind entweder:
   - wählt das richtige **Wort** aus 4 Antworten,
   - wählt den richtigen **Anfangsbuchstaben**, oder
   - **tippt das Wort** ein (schwierigste Stufe, Tastatur des Geräts).

   Die Aufgabearten können gemischt ("Abwechselnd") oder fest eingestellt
   werden.

## Einstellungen

- **Große Buchstaben (AN/AN)** – alle Wörter werden nur in VERSALIEN
  angezeigt, damit das Lesenlernen mit den großen Buchstaben (Fibel-Prinzip)
  nicht durch Gemischt-Schrift gestört wird. Standard: AN.
- **Aufgabentyp des Bildausschnitt-Spiels** (siehe oben).

Einstellungen und geschaffte Spiele werden im **IndexedDB** des Browsers
gespeichert (`bibitina-lesen-lernen`).

## Neue Bilder hinzufügen – ohne Quellcode

> **OpenCode-Runbook:** `instruction.md` enthält die vollständige,
> selbsterklärende Anleitung zum Hinzufügen neuer Bilder (inkl.
> interaktivem Editor) – ohne weitere Coderecherche.

Alle Inhalte stecken in JSON-Dateien:

1. Bild nach `public/wimmelbilder/` legen (oder eine externe URL nutzen).
2. Datei `public/levels/mein-bild.json` anlegen:

   ```json
   {
     "id": "mein-bild",
     "title": "Titel des Bildes",
     "image": {
       "src": "wimmelbilder/mein-bild.jpeg",
       "credit": ""
     },
     "words": [
       { "word": "Pferd", "box": { "x": 0.38, "y": 0.52, "w": 0.18, "h": 0.30 } }
     ]
   }
   ```

   - `box`-Koordinaten sind **relativ** (0 bis 1) zur Bildbreite/-höhe:
     `x`/`y` = linke obere Ecke, `w`/`h` = Breite/Höhe des Objekts.
   - `image.src` darf auch eine **vollständige externe URL** sein
     (Beispiel: `public/levels/im-internet.json`, Wikimedia-Commons-Foto,
     CC BY-SA 4.0, Dietmar Rabich). Der Host muss CORS erlauben
     (`Access-Control-Allow-Origin`).
3. Den Dateinamen in `public/levels/levels.json` in die Liste `levels`
   eintragen. Fertig.

## Entwicklung

```sh
npm install
npm start          # http://localhost:4200
npm run build      # Produktion in dist/lesen-lernen
```

## Quellen der Wimmelbilder

Die mitgelieferten Illustrationen in `public/wimmelbilder/` wurden
KI-generiert (Gemini) und sind im Stil des Reiterhof-Themas gehalten.

Das Favicon (`public/favicon.svg`) basiert auf dem Twemoji-„Pferdegesicht"
(© Twitter und Mitwirkende, CC-BY 4.0,
https://github.com/twitter/twemoji) auf einer Türkis-Karte.
