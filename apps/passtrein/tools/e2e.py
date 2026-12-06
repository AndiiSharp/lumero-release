"""E2E-Abnahme auf einem Android-Gerät/Emulator per adb + uiautomator.
Aufruf: python -I tools/e2e.py <serial> <ausgabeordner> [szenario ...]
Schreibt results.json (PASS/FAIL je Schritt), Screenshots und uiautomator-Dumps.
Fasst nur das Paket de.lumvero.passtrein an (plus Systemeinstellungen Dunkelmodus/Schriftgröße, die am Ende zurückgesetzt werden)."""
import json, os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

PKG = 'de.lumvero.passtrein'
SERIAL = sys.argv[1]
OUT = sys.argv[2]
ONLY = sys.argv[3:]
os.makedirs(OUT, exist_ok=True)
results = []


def adb(*a, check=True, binary=False):
    r = subprocess.run(['adb', '-s', SERIAL, *a], capture_output=True)
    if check and r.returncode != 0:
        raise RuntimeError(f'adb {a} -> {r.stderr.decode(errors="ignore")}')
    return r.stdout if binary else r.stdout.decode('utf-8', errors='ignore')


def dump():
    for _ in range(4):
        x = adb('exec-out', 'uiautomator', 'dump', '/dev/tty', check=False)
        i = x.find('<?xml')
        if i >= 0:
            x = x[i:x.rfind('>') + 1]
            try:
                return ET.fromstring(x)
            except ET.ParseError:
                pass
        time.sleep(0.5)
    raise RuntimeError('uiautomator dump failed')


def nodes(root):
    return list(root.iter('node'))


def center(n):
    a, b, c, d = map(int, re.findall(r'\d+', n.get('bounds')))
    return (a + c) // 2, (b + d) // 2


def find(pred, timeout=8.0, scroll=True):
    end = time.time() + timeout
    tries = 0
    while time.time() < end:
        root = dump()
        for n in nodes(root):
            if pred(n):
                return n
        if scroll and tries >= 1:
            swipe_up()
        tries += 1
        time.sleep(0.3)
    return None


def by_id(tid):
    return lambda n: n.get('resource-id') == tid or n.get('resource-id', '').endswith('/' + tid)


def by_text(t, exact=False):
    tl = t.lower()
    def f(n):
        a, b = (n.get('text') or '').lower(), (n.get('content-desc') or '').lower()
        return (a == tl or b == tl) if exact else (tl in a or tl in b)
    return f


def tap(pred, what, timeout=8.0, scroll=True):
    n = find(pred, timeout, scroll)
    if n is None:
        raise RuntimeError(f'nicht gefunden: {what}')
    x, y = center(n)
    adb('shell', 'input', 'tap', str(x), str(y))
    time.sleep(0.45)


def visible_tap(pred, what, timeout=8.0):
    # Nur Elemente oberhalb der Fußleiste antippen; sonst erst scrollen.
    hide_kb()
    for _ in range(6):
        n = find(pred, timeout, scroll=True)
        if n is None:
            break
        x, y = center(n)
        if 290 < y < 2110:
            adb('shell', 'input', 'tap', str(x), str(y))
            time.sleep(0.45)
            return
        if y >= 2110:
            swipe_up()
        else:
            swipe_down()
    raise RuntimeError(f'nicht sichtbar: {what}')


def type_into(tid, text):
    visible_tap(by_id(tid), tid)
    adb('shell', 'input', 'keyevent', 'KEYCODE_MOVE_END')
    adb('shell', 'input', 'keyevent', *(['KEYCODE_DEL'] * 40))
    if text:
        adb('shell', 'input', 'text', text.replace(' ', '%s'))
    time.sleep(0.2)


def swipe_up():
    hide_kb()
    adb('shell', 'input', 'swipe', '540', '1500', '540', '700', '250')
    time.sleep(0.4)


def swipe_down():
    hide_kb()
    adb('shell', 'input', 'swipe', '540', '700', '540', '1500', '250')
    time.sleep(0.3)


def back():
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    time.sleep(0.6)


def hide_kb():
    # Tastatur schließen, ohne zu navigieren (nur wenn offen)
    if 'mInputShown=true' in adb('shell', 'dumpsys', 'input_method', check=False):
        back()


def shot(name):
    png = adb('exec-out', 'screencap', '-p', binary=True)
    p = os.path.join(OUT, f'{name}.png')
    with open(p, 'wb') as f:
        f.write(png)
    return p


def screen_text():
    return ' | '.join(filter(None, [(n.get('text') or n.get('content-desc') or '') for n in nodes(dump())]))


def has_text(t, timeout=6.0, scroll=True):
    return find(by_text(t), timeout, scroll) is not None


def launch():
    adb('shell', 'monkey', '-p', PKG, '-c', 'android.intent.category.LAUNCHER', '1', check=False)
    time.sleep(2.5)


def cold_restart():
    adb('shell', 'am', 'force-stop', PKG)
    time.sleep(0.8)
    launch()


def step(sid, name, fn):
    if ONLY and sid.split('-')[0] not in ONLY:
        return
    t0 = time.time()
    try:
        note = fn() or ''
        status = 'PASS'
    except Exception as e:  # noqa
        note = str(e)
        status = 'FAIL'
        try:
            shot(f'FAIL-{sid}')
        except Exception:
            pass
    results.append({'id': sid, 'name': name, 'status': status, 'note': note, 'seconds': round(time.time() - t0, 2)})
    print(f'{status} {sid} {name} {note}')
    with open(os.path.join(OUT, 'results.json'), 'w', encoding='utf-8') as f:
        json.dump(results, f, ensure_ascii=False, indent=1)


def crashes():
    log = adb('logcat', '-d', '-b', 'crash', check=False)
    return [l for l in log.splitlines() if PKG in l]


def new_space(template=None, name=None, w='', h='', d=''):
    tap(by_id('new-space'), 'new-space')
    if template:
        tap(by_text(template, exact=True), template, scroll=False)
    if name:
        type_into('space-name', name)
    type_into('space-w', w)
    type_into('space-h', h)
    type_into('space-d', d)
    hide_kb()
    tap(by_id('save-space'), 'save-space', scroll=False)


def new_cand(name, w, h, d, back_cl=None, rotate=False, side=None):
    tap(by_id('add-cand'), 'add-cand', scroll=False)
    type_into('cand-name', name)
    type_into('cand-w', w)
    type_into('cand-h', h)
    type_into('cand-d', d)
    hide_kb()
    if back_cl or side:
        visible_tap(by_id('toggle-clearance'), 'toggle-clearance')
        if back_cl:
            type_into('cl-back', back_cl)
        if side:
            type_into('cl-left', side[0]); type_into('cl-right', side[1])
        hide_kb()
    if rotate:
        visible_tap(by_id('toggle-rotate'), 'toggle-rotate')


# ---------------- Szenarien ----------------

def s_fresh():
    adb('shell', 'pm', 'clear', PKG)
    adb('logcat', '-c', check=False)
    launch()
    if not has_text('Passt das Möbelstück dahin?', 10, scroll=False) and not has_text('Will that piece fit there?', 2, scroll=False):
        raise RuntimeError('Leerer Startscreen fehlt')
    shot('01-start-leer-systemsprache')
    sys_en = has_text('Will that piece fit there?', 1, scroll=False)
    tap(by_id('open-settings'), 'settings', scroll=False)
    tap(by_text('Deutsch', exact=True), 'Deutsch', scroll=False)
    back()
    if not has_text('Passt das Möbelstück dahin?', 5, scroll=False):
        raise RuntimeError('Umschalten auf Deutsch fehlgeschlagen')
    shot('01-start-leer')
    return 'Systemsprache ' + ('Englisch erkannt' if sys_en else 'Deutsch') + ', in-App auf Deutsch gestellt'


def s_core():
    t0 = time.time()
    new_space('Waschmaschinen-Nische', None, '60', '85', '60')
    if not find(by_id('add-cand'), 6, scroll=False):
        raise RuntimeError('Platzansicht nicht erreicht')
    shot('02-platz-angelegt')
    new_cand('Waschmaschine A', '59,5', '84.5', '61', back_cl='3')
    ok = has_text('4 cm zu tief', 6)
    t_result = time.time() - t0
    shot('03-live-ergebnis-4cm-zu-tief')
    if not ok:
        raise RuntimeError('Erwartet „4 cm zu tief“; Bildschirm: ' + screen_text()[:400])
    if not has_text('61 cm Waschmaschine A + 3 cm Abstand = 64 cm benötigt. Verfügbar: 60 cm.', 4):
        raise RuntimeError('Rechenweg fehlt: ' + screen_text()[:400])
    tap(by_id('save-cand'), 'save-cand', scroll=False)
    if not has_text('4 cm zu tief', 6, scroll=False):
        raise RuntimeError('Ergebnisansicht nach Speichern fehlt')
    shot('04-ergebnis-gespeichert')
    return f'automatisierter Durchlauf bis Ergebnis: {t_result:.1f} s (adb-Eingaben, nicht menschlich gemessen)'


def s_compare():
    back()  # zur Platzansicht
    new_cand('Waschmaschine B', '59,5', '84,5', '55', back_cl='3')
    tap(by_id('save-cand'), 'save-cand', scroll=False)
    back()
    new_cand('Trockner C', '60', '80', '55')
    if not has_text('Kein Spielraum', 6):
        raise RuntimeError('Exakt-Fall nicht als „Kein Spielraum“: ' + screen_text()[:300])
    tap(by_id('save-cand'), 'save-cand', scroll=False)
    back()
    swipe_down()
    time.sleep(0.5)
    txt = screen_text()
    shot('05-vergleich')
    # Reihenfolge: B (passt) vor C (kein Spielraum) vor A (zu groß)
    order = [txt.find('Waschmaschine B'), txt.find('Trockner C'), txt.find('Waschmaschine A')]
    if -1 in order:
        swipe_up(); txt += ' | ' + screen_text()
        order = [txt.find('Waschmaschine B'), txt.find('Trockner C'), txt.find('Waschmaschine A')]
    if not (order[0] < order[1] < order[2]):
        raise RuntimeError(f'Sortierung falsch: {order}')
    return 'Reihenfolge B, C, A korrekt'


def s_share():
    swipe_down()
    visible_tap(by_id('share-space'), 'share-space')
    if not has_text('Als PDF teilen', 6):
        raise RuntimeError('Teilen-Vorschau fehlt')
    shot('06-masskarte-vorschau')
    tap(by_id('share-pdf'), 'share-pdf', scroll=True)
    time.sleep(3.0)
    shot('07-teilen-menue')
    focus = adb('shell', 'dumpsys', 'window', check=False)
    m = re.search(r'mCurrentFocus=.*', focus)
    back()  # Teilen-Menü abbrechen
    time.sleep(1.0)
    if not has_text('Als PDF teilen', 6, scroll=False):
        raise RuntimeError('Nach Abbruch nicht zurück in der App')
    back()
    return (m.group(0) if m else '')[:160]


def s_cold():
    cold_restart()
    if not has_text('Waschmaschinen-Nische', 8, scroll=False):
        raise RuntimeError('Platz nach Kaltstart nicht gefunden')
    visible_tap(by_text('Waschmaschinen-Nische'), 'space')
    for t in ('Waschmaschine A', 'Waschmaschine B', 'Trockner C'):
        if not has_text(t, 5):
            raise RuntimeError(f'{t} nach Kaltstart fehlt')
    back()
    return 'alle 3 Möbel nach Force-Stop vorhanden'


def s_more_spaces():
    new_space('Sofaecke', None, '240', '90', '100')
    new_cand('Sofa Lina', '220', '85', '95')
    tap(by_id('save-cand'), 'save-cand', scroll=False)
    back(); back()
    new_space('Schrankwand', None, '300', '250', '')
    back()
    time.sleep(0.6)
    shot('08-gespeicherte-plaetze')


def s_validation():
    tap(by_id('new-space'), 'new-space')
    type_into('space-name', 'Test')
    type_into('space-w', '-5')
    type_into('space-h', '59,55')
    type_into('space-d', '3000')
    hide_kb()
    errs = [has_text('Kein negativer Wert', 3), has_text('Höchstens 1 Nachkommastelle', 3), has_text('Unrealistisch groß', 3)]
    shot('09-validierung')
    tap(by_id('save-space'), 'save-space', scroll=False)
    stay = find(by_id('save-space'), 3, scroll=False) is not None
    back()  # Verwerfen-Dialog
    dialog = has_text('Änderungen verwerfen?', 4, scroll=False)
    shot('10-verwerfen-dialog')
    tap(by_text('Weiter bearbeiten', exact=True), 'keep', scroll=False)
    kept = has_text('Test', 3)
    back()
    tap(by_text('Verwerfen', exact=True), 'discard', scroll=False)
    if not all(errs) or not stay or not dialog or not kept:
        raise RuntimeError(f'errs={errs} stay={stay} dialog={dialog} kept={kept}')


def s_rotate():
    visible_tap(by_text('Sofaecke'), 'Sofaecke')
    new_cand('Sofa quer', '95', '85', '230')
    a = has_text('zu tief', 5)
    visible_tap(by_id('toggle-rotate'), 'toggle-rotate')
    b = has_text('Gedreht: Breite 230 cm', 5)
    c = has_text('Passt laut Maßen', 5)
    shot('11-gedreht')
    back()
    tap(by_text('Verwerfen', exact=True), 'discard', scroll=False)
    back()
    if not (a and b and c):
        raise RuntimeError(f'vorher zu tief={a} hinweis={b} danach passt={c}')


def s_dark_bigfont():
    adb('shell', 'cmd', 'uimode', 'night', 'yes', check=False)
    adb('shell', 'settings', 'put', 'system', 'font_scale', '1.3', check=False)
    cold_restart()
    visible_tap(by_text('Waschmaschinen-Nische'), 'space')
    visible_tap(by_id('cand-Waschmaschine A'), 'cand A')
    time.sleep(0.8)
    shot('12-dunkel-grosse-schrift-ergebnis')
    ok = has_text('4 cm zu tief', 4, scroll=False)
    back(); back()
    adb('shell', 'cmd', 'uimode', 'night', 'no', check=False)
    adb('shell', 'settings', 'put', 'system', 'font_scale', '1.0', check=False)
    if not ok:
        raise RuntimeError('Ergebnis im Dunkelmodus/große Schrift nicht lesbar gefunden')


def s_english():
    tap(by_id('open-settings'), 'settings', scroll=False)
    tap(by_text('English', exact=True), 'English')
    tap(by_text('mm', exact=True), 'mm')
    back()
    visible_tap(by_text('Waschmaschinen-Nische'), 'space')
    visible_tap(by_id('cand-Waschmaschine A'), 'cand A')
    ok1 = has_text('40 mm too deep', 5, scroll=False)
    ok2 = has_text('610 mm Waschmaschine A + 30 mm clearance = 640 mm needed. Available: 600 mm.', 5)
    shot('13-englisch-mm')
    back(); back()
    tap(by_id('open-settings'), 'settings', scroll=False)
    tap(by_text('Deutsch', exact=True), 'Deutsch')
    tap(by_text('cm', exact=True), 'cm')
    back()
    if not (ok1 and ok2):
        raise RuntimeError(f'en headline={ok1} calc={ok2}')


def s_background():
    visible_tap(by_text('Waschmaschinen-Nische'), 'space')
    tap(by_id('add-cand'), 'add-cand', scroll=False)
    type_into('cand-name', 'Halbfertig')
    type_into('cand-w', '50')
    adb('shell', 'input', 'keyevent', 'KEYCODE_HOME')
    time.sleep(1.5)
    launch()
    time.sleep(1.0)
    kept = has_text('Halbfertig', 5)
    hide_kb()
    back()
    tap(by_text('Verwerfen', exact=True), 'discard', scroll=False)
    back()
    if not kept:
        raise RuntimeError('Eingabe nach Hintergrund verloren')


def s_photo_denied():
    visible_tap(by_text('Waschmaschinen-Nische'), 'space')
    visible_tap(by_id('edit-space'), 'edit-space')
    visible_tap(by_id('photo-camera'), 'camera')
    time.sleep(1.5)
    deny = find(lambda n: (n.get('text') or '').lower().replace('’', "'") in ("don't allow", 'nicht zulassen', 'deny', 'ablehnen'), 6, scroll=False)
    if deny is None:
        raise RuntimeError('Berechtigungsdialog nicht gefunden: ' + screen_text()[:300])
    x, y = center(deny)
    adb('shell', 'input', 'tap', str(x), str(y))
    time.sleep(1.0)
    ok = has_text('Kein Zugriff erlaubt', 5)
    shot('14-kamera-abgelehnt')
    back()
    discard = find(by_text('Verwerfen', exact=True), 2, scroll=False)
    if discard is not None:
        x, y = center(discard); adb('shell', 'input', 'tap', str(x), str(y)); time.sleep(0.5)
    back()
    if not ok:
        raise RuntimeError('Hinweis nach Ablehnung fehlt')


def s_photo_pick():
    visible_tap(by_text('Sofaecke'), 'space')
    visible_tap(by_id('edit-space'), 'edit-space')
    visible_tap(by_id('photo-library'), 'library')
    time.sleep(2.5)
    shot('15-fotoauswahl-system')
    # erstes Bild im System-Photo-Picker antippen
    img = find(lambda n: 'Photo taken' in (n.get('content-desc') or '') or 'Foto aufgenommen' in (n.get('content-desc') or '') or n.get('class') == 'android.widget.ImageView' and n.get('clickable') == 'true', 6, scroll=False)
    if img is None:
        raise RuntimeError('Kein Bild im Picker: ' + screen_text()[:300])
    x, y = center(img); adb('shell', 'input', 'tap', str(x), str(y))
    time.sleep(4.0)
    has_remove = has_text('Foto entfernen', 6)
    tap(by_id('save-space'), 'save', scroll=False)
    time.sleep(0.8)
    shot('16-platz-mit-foto')
    cold_restart()
    visible_tap(by_text('Sofaecke'), 'space')
    time.sleep(1)
    missing = has_text('Foto nicht mehr vorhanden', 2, scroll=False)
    back()
    if not has_remove or missing:
        raise RuntimeError(f'remove-button={has_remove} missing-after-restart={missing}')


def s_rapid():
    visible_tap(by_text('Waschmaschinen-Nische'), 'space')
    visible_tap(by_id('edit-space'), 'edit')
    type_into('space-name', 'Nische Bad lang ' + 'x' * 120)
    hide_kb()
    n = find(by_id('save-space'), 3, scroll=False)
    x, y = center(n)
    for _ in range(5):
        adb('shell', 'input', 'tap', str(x), str(y))
    time.sleep(1.5)
    cold_restart()
    ok = has_text('Nische Bad lang', 6, scroll=False)
    shot('17-langer-name')
    if not ok:
        raise RuntimeError('Langer Name nach Schnell-Speichern/Neustart fehlt')


def s_delete():
    visible_tap(by_text('Schrankwand'), 'space')
    swipe_up(); swipe_up()
    visible_tap(by_id('delete-space'), 'delete')
    tap(by_text('Löschen', exact=True), 'confirm', scroll=False)
    time.sleep(1)
    cold_restart()
    gone = not has_text('Schrankwand', 3, scroll=False)
    others = has_text('Sofaecke', 3) and has_text('Nische Bad lang', 3)
    if not (gone and others):
        raise RuntimeError(f'gone={gone} others={others}')


def s_crash():
    c = crashes()
    if c:
        raise RuntimeError('Crash-Log: ' + ' / '.join(c[:5]))
    return 'kein Eintrag im crash-Puffer für ' + PKG


STEPS = [
    ('A01', 'Neuinstallation/leerer Start', s_fresh),
    ('A02', 'Kernpfad: Nische + Waschmaschine → 4 cm zu tief mit Rechenweg', s_core),
    ('A03', 'Vergleich 3 Kandidaten, Sortierung', s_compare),
    ('A04', 'Maßkarte: Vorschau, PDF, Teilen-Menü abbrechen', s_share),
    ('A05', 'Kaltstart: Daten wiedergefunden', s_cold),
    ('A06', 'Weitere Plätze (Liste)', s_more_spaces),
    ('A07', 'Validierung + Verwerfen-Dialog', s_validation),
    ('A08', 'Bewusst drehen', s_rotate),
    ('A09', 'Dunkelmodus + Schrift 130 %', s_dark_bigfont),
    ('A10', 'Englisch + mm', s_english),
    ('A11', 'Hintergrund und zurück: Eingabe bleibt', s_background),
    ('A12', 'Kamera-Berechtigung abgelehnt', s_photo_denied),
    ('A13', 'Foto aus System-Picker (großes Bild) + Kaltstart', s_photo_pick),
    ('A14', 'Schnelles Mehrfach-Speichern, langer Text', s_rapid),
    ('A15', 'Löschen ohne Nebenwirkung', s_delete),
    ('A16', 'Crash-Puffer leer', s_crash),
]

if __name__ == '__main__':
    for sid, name, fn in STEPS:
        step(sid, name, fn)
    p = sum(r['status'] == 'PASS' for r in results)
    print(f'{p}/{len(results)} PASS')
