#!/usr/bin/env python3
"""Writes the App Review notes (answers to Guideline 2.1 'Information Needed') into ci/meta/<slug>.json.
Honest about point 1: the developer has no physical test device; the recording comes from the iOS Simulator."""
import json, pathlib

BASE = "https://andiisharp.github.io/lumero-apps/videos/"

REC = ("1. Screen recording: we are a one-person developer and currently have no physical iOS test device. "
       "The recording below was made in the iOS Simulator (iPhone 17 Pro Max, iOS 26.2, Xcode 26.3) with the identical "
       "release build that was submitted. It starts with launching the app and shows the typical user flow: {v}\n"
       "The app has no account registration, no login, no user-generated content shared with others and no paid content.\n\n")

TAIL = ("\n\n4. External services: none. The app works fully offline: no account, no login, no server, no analytics, "
        "no ads, no in-app purchases, no AI services. All data is stored locally on the device only.\n"
        "5. Regional differences: none. The app works identically in all regions (German user interface).\n"
        "6. Regulated industry or third-party material: not applicable. All content and artwork are our own.\n\n"
        "No demo account is needed.")

APPS = {
    "sudoku": ("sudoku-demo.mp4",
        "2. Purpose and audience: Lumero Sudoku is a classic offline Sudoku game for adults and teens who want a short logic "
        "break. Every puzzle is generated so that it has exactly one solution (checked by a solver), so players never have to guess.\n\n"
        "3. How to use: Launch the app, choose \"Leicht\" (easy), \"Mittel\" or \"Schwer\", tap an empty cell, then tap a number below "
        "the grid. Conflicting numbers are marked red. \"Notizen\" toggles pencil marks, \"Hinweis\" fills one correct cell, "
        "\"Zurück\" undoes. The game is saved after every move. Tab \"Statistik\" shows solved puzzles and best times."),
    "einheitenrechner": ("einheiten-demo.mp4",
        "2. Purpose and audience: Lumero Einheiten is an offline unit converter for everyday use (cooking, travel, cars, tech) "
        "for German-speaking users. It converts units quickly and correctly without internet or ads.\n\n"
        "3. How to use: Launch the app, pick a category (e.g. \"Temperatur\"), type a value (e.g. 100); the result (212 °F) appears "
        "immediately. \"ändern\" picks other units, the arrow button swaps them, \"Kopieren\" copies the result, \"Merken\" saves the "
        "conversion to the tab \"Gemerkt\"."),
    "habit-tracker": ("gewohnheiten-demo.mp4",
        "2. Purpose and audience: Lumero Gewohnheiten is a simple habit tracker for adults who want to keep small daily or weekly "
        "routines (e.g. drinking water, reading). Streaks and completion rates help them stay motivated. It is not a medical app.\n\n"
        "3. How to use: Launch the app, tap a suggestion (e.g. \"Wasser trinken\") or \"Neu\" to create a habit, then tap the round "
        "check button to mark today as done; the 7-day strip lets users fill in past days. Tapping a habit opens its calendar "
        "and statistics. Tab \"Übersicht\" shows the last four weeks."),
    "vokabeltrainer": ("vokabeln-demo.mp4",
        "2. Purpose and audience: Lumero Vokabeln is a flashcard vocabulary trainer for students and adult learners. Users enter "
        "their own words and review them with spaced repetition (1, 3, 7, 14 ... days).\n\n"
        "3. How to use: Launch the app, open tab \"Vokabeln\", tap \"20 Wörter laden\" (optional English starter set) or \"Neu\", "
        "then tab \"Lernen\", \"Lernen starten\", \"Aufdecken\", \"Gewusst\" or \"Nochmal\". Mode \"Eintippen\" lets users type the "
        "answer. Tab \"Fortschritt\" shows the learning progress."),
    "notiz-journal": ("journal-demo.mp4",
        "2. Purpose and audience: Lumero Journal is a private offline diary for adults. Users write entries with a mood, an "
        "optional title and checklist items, and look back by calendar and \"on this day\".\n\n"
        "3. How to use: Launch the app, tap \"Schreiben\", choose a mood and type text; it saves automatically; tap \"Fertig\". "
        "\"Aufgabe\" inserts a checklist item. The search field filters entries. Tab \"Rückblick\" shows a month calendar with moods. "
        "Entries are never shared with other users."),
    "blockpuzzle": ("bloecke-demo.mp4",
        "2. Purpose and audience: Lumero Blöcke is a calm offline block-placing puzzle for adults and teens. Players place "
        "three given pieces on an 8x8 board; full rows and columns disappear. There is no time pressure.\n\n"
        "3. How to use: Launch the app, tap one of the three pieces below the board, then tap a free cell on the board to "
        "place it. Full rows/columns are cleared and score points. The game ends when no piece fits; \"Nochmal spielen\" or "
        "\"Neu\" starts a new game. The game is saved automatically."),
    "memory": ("paare-demo.mp4",
        "2. Purpose and audience: Lumero Paare is the classic offline memory (concentration) card game for children, adults "
        "and seniors who want to train their memory. Three levels with 6, 8 or 10 pairs.\n\n"
        "3. How to use: Launch the app, choose \"Leicht\", \"Mittel\" or \"Schwer\", tap two cards to turn them over; equal pictures "
        "stay open, others turn back. Moves and time are counted; tab \"Bestwerte\" shows the best results per level."),
    "solitaer-sammlung": ("patience-demo.mp4",
        "2. Purpose and audience: Lumero Patience is the classic Klondike solitaire card game for adults who enjoy a calm "
        "single-player card game. No gambling, no betting, no virtual currency.\n\n"
        "3. How to use: Launch the app; a game is dealt automatically. Tap the stock (top left) to turn cards, tap any face-up "
        "card to move it automatically to the best valid place. \"↶\" undoes, \"Neu\" deals a new game, the buttons at the bottom "
        "switch between drawing 1 or 3 cards. \"Automatisch beenden\" appears when all cards are face up."),
    "mahjong": ("steine-demo.mp4",
        "2. Purpose and audience: Lumero Steine is a calm offline tile-matching game for adults: remove a pyramid of 56 "
        "tiles pair by pair. It uses our own simple symbols. Every deal is generated to be solvable. No gambling.\n\n"
        "3. How to use: Launch the app; a pyramid is dealt. Tap two equal free tiles (nothing on top, left or right side "
        "open) to remove them. \"Tipp\" highlights a free pair, \"Zurück\" undoes, \"Mischen\" re-deals the remaining tiles, "
        "\"Neu\" starts a new game."),
    "wissenschaftlicher-rechner": ("rechner-demo.mp4",
        "2. Purpose and audience: Lumero Rechner is an offline scientific calculator for students and adults "
        "(operator precedence, brackets, powers, trigonometry in degrees or radians, ln/log, roots, factorial, history).\n\n"
        "3. How to use: Launch the app and type an expression with the keys, e.g. 2 + 3 × 4, then \"=\" (result 14). "
        "DEG/RAD switches the angle unit, \"Ans\" inserts the last result, tab \"Verlauf\" lists previous calculations "
        "(tap to reuse). Expressions are parsed by our own parser; nothing is executed as code."),
    "rezeptverwaltung": ("rezepte-demo.mp4",
        "2. Purpose and audience: Lumero Rezepte is a personal cookbook for home cooks. It scales ingredient amounts to the number "
        "of servings, shows a large step-by-step cooking mode and builds a shopping list.\n\n"
        "3. How to use: Launch the app, tap \"Beispielrezept Linsensuppe anlegen\" (or \"Rezept\" to add one), open the recipe, change "
        "servings with +/- (amounts update), tap \"Kochmodus starten\" for the step-by-step view, then \"Fehlendes auf die "
        "Einkaufsliste\"; tab \"Einkauf\" shows the list."),
}

if __name__ == "__main__":
    root = pathlib.Path(__file__).parent / "meta"
    for slug, (video, body) in APPS.items():
        p = root / f"{slug}.json"
        m = json.loads(p.read_text(encoding="utf-8"))
        m["reviewNotes"] = REC.format(v=BASE + video) + body + TAIL
        assert len(m["reviewNotes"]) < 4000, slug
        p.write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(slug, len(m["reviewNotes"]))
