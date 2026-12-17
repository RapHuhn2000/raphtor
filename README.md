<div align="center">

<a href="https://raphuhn2000.github.io/raphtor/"><img src="docs/banner.png" alt="Raphtor – Dein Browser. Deine Regeln." width="100%"></a>

<br>

[![Download](https://img.shields.io/badge/⬇_Download_für_Windows-7c5cff?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/RapHuhn2000/raphtor/releases/latest/download/Raphtor-Setup.exe)
[![Webseite](https://img.shields.io/badge/🦖_Webseite-2b2b36?style=for-the-badge)](https://raphuhn2000.github.io/raphtor/)
[![Android](https://img.shields.io/badge/📱_Android-2b2b36?style=for-the-badge)](https://github.com/RapHuhn2000/raphtor-handybrowser)

[![Version](https://img.shields.io/github/v/release/RapHuhn2000/raphtor?style=flat-square&color=5b6cff&label=Version)](https://github.com/RapHuhn2000/raphtor/releases/latest)
[![Lizenz](https://img.shields.io/badge/Lizenz-MIT-5b6cff?style=flat-square)](LICENSE)

**Deutsch** · [English](README.en.md)

</div>

<br>

Raphtor ist ein Browser für Windows: dunkel, aufgeräumt und mit allem an Bord, wofür du sonst Erweiterungen brauchst. Er läuft auf Chromium und fühlt sich deshalb sofort vertraut an.

**Neu in 0.3.29:** sieben Designs (Kaminfeuer, Teestube, Waldhütte und mehr), ein kleiner Raptor auf der Startseite, weiche Hintergrund-Animationen (abschaltbar) und das Minispiel Raptor-Snake, wenn kein Internet da ist. Add-on-Startseiten übernehmen Design und Raptor automatisch.

## ✨ Das Wichtigste

<table>
<tr>
<td width="42%" valign="middle">
<h3>🗂️ Speed Dial</h3>
<p>Neu als Add-On: deine Seiten als kompakte Kacheln.</p>
<ul>
<li>Gruppen und eigene Bilder</li>
<li>Verschieben durch Gedrückthalten</li>
<li>⋮ → Add-Ons → Installieren</li>
</ul>
</td>
<td width="58%"><img src="docs/speeddial.webp" alt="Speed Dial"></td>
</tr>
<tr>
<td width="58%"><img src="docs/dunkel.webp" alt="Abgedunkelte Webseite"></td>
<td width="42%" valign="middle">
<h3>🌙 Dunkel und ohne Werbung</h3>
<p>Jede Seite wird abgedunkelt.</p>
<ul>
<li>Werbeblocker per DNS und Filterlisten</li>
<li>Cookie-Banner und YouTube-Werbung verschwinden</li>
<li>Twitch-Werbung wird umgangen oder stumm abgedeckt</li>
</ul>
</td>
</tr>
<tr>
<td width="42%" valign="middle">
<h3>✏️ PDF-Editor</h3>
<p>PDF öffnen und Text direkt ändern.</p>
<ul>
<li>Schriftart, Größe, Farbe</li>
<li>Neuen Text einfügen</li>
</ul>
</td>
<td width="58%"><img src="docs/pdf-editor.png" alt="PDF-Editor"></td>
</tr>
<tr>
<td width="58%"><img src="docs/sicherung.webp" alt="Sicherung"></td>
<td width="42%" valign="middle">
<h3>💾 Sicherung</h3>
<p>Eine Datei für alles, zum Wiedereinspielen.</p>
<ul>
<li>Einstellungen, Lesezeichen, Tabs, Kacheln</li>
<li>Passwörter bleiben verschlüsselt</li>
<li>Ohne Anmeldungen auf Webseiten</li>
</ul>
</td>
</tr>
</table>

## 🧰 Außerdem eingebaut

| | | |
|---|---|---|
| 🔑 **Passwortmanager**<br>AES-256 mit Autofill | ⚡ **Flott**<br>Inaktive Tabs schlafen | 🔒 **Schutz**<br>Phishing-Warnung, Tracking entfernt |
| 👥 **Profile**<br>und privates Fenster | 📑 **Tabs**<br>Gruppen, Anheften, Mittelklick | 🔊 **Lauter**<br>bis 400 % und Bild-in-Bild |
| 📌 **Verknüpfungen**<br>Seiten auf den Desktop | 🏠 **Heimnetz**<br>eigene Zertifikate erlaubt | 🔄 **Updates**<br>meldet Raphtor selbst |

## 🧩 Add-Ons

Ab Version 0.3.16 lässt sich Raphtor erweitern. Geladen wird aus dem Ordner [addons](addons), jede Datei wird mit einer Prüfsumme kontrolliert.

| Add-On | Was es macht |
|---|---|
| **[Raphtor Speed Dial](addons/speeddial)** | Startseite mit kompakten Kacheln in Gruppen, Hintergrund einstellbar, Export und Import. |

## 🚀 Installieren

1. [**Raphtor-Setup.exe herunterladen**](https://github.com/RapHuhn2000/raphtor/releases/latest/download/Raphtor-Setup.exe) (alle Versionen unter [Releases](https://github.com/RapHuhn2000/raphtor/releases)).
2. Installer starten und den Schritten folgen.
3. Fertig. Neue Versionen meldet Raphtor selbst.

> [!NOTE]
> Windows zeigt eventuell „Der Computer wurde durch Windows geschützt“, weil der Installer nicht signiert ist.
> Dann auf **Weitere Informationen → Trotzdem ausführen** klicken.

## 💬 Feedback

[🐞 Fehler melden](https://github.com/RapHuhn2000/raphtor/issues/new?template=fehler.yml) · [💡 Idee vorschlagen](https://github.com/RapHuhn2000/raphtor/issues/new?template=idee.yml)

<details>
<summary><b>🛠️ Selbst bauen</b></summary>

```
npm install
npm start
```

</details>

## 📄 Lizenz

MIT, Copyright (c) 2026 RapHuhn2000. Jeder darf Raphtor nutzen, ändern und weitergeben, solange der Hinweis auf den Urheber erhalten bleibt. Siehe [LICENSE](LICENSE). Enthaltene Software: Electron und Chromium (eigene Lizenzen).
