#!/usr/bin/env python3
"""Fixes for 'Lumvero: Brettspiele offline' (App Review 2.3.6 / 5.2.1 / 2.1a).
  python3 ci/lumvero_fix.py inspect   -> prints localizations, keywords, age rating, screenshot URLs
  python3 ci/lumvero_fix.py apply     -> removes the 'Reversi' mark from metadata, sets simulated gambling to NONE,
                                         writes the review notes
"""
import sys, json, re
sys.path.insert(0, 'ci')
import asc

BUNDLE = 'de.lumvero.boardgames'
NAMES = {'de': 'Wendesteine', 'en': 'Flip Stones', 'fr': 'Retourne-pions', 'es': 'Volteafichas', 'pl': 'Odwracanki'}
NOTES = ("Changes in this build (response to the review of November 26 and 30):\n"
         "1. Guideline 2.3.6 / simulated gambling: the iOS build contains no casino or betting game. Blackjack and "
         "Nain Jaune are not included in the iOS version. No game involves wagers, betting or chance-based rewards. The app "
         "shows in-game coins: they are earned only by playing rounds and can only be spent on hints and fixed-price cosmetic "
         "unlocks (color themes, mascots). Coins cannot be bought, cashed out, wagered or won by chance; there are no in-app "
         "purchases. The age rating questionnaire has been corrected accordingly (simulated gambling: none).\n"
         "2. Guideline 5.2.1: the mark \"Reversi\" has been removed from the app (game is now called \"Wendesteine\" / "
         "\"Flip Stones\"), from the description, keywords and promotional text.\n"
         "3. Guideline 2.1(a): the Home, Awards and Profile screens can now be scrolled to the bottom on iPad and iPhone "
         "(scrolling of the web view was disabled in the iOS configuration).\n\n"
         "The app works fully offline: no account, no login, no ads, no in-app purchases, no analytics.")


def app():
    apps = asc.get_all(f"/v1/apps?filter[bundleId]={BUNDLE}")
    return [a for a in apps if a['attributes']['bundleId'] == BUNDLE][0]


def version(app_id):
    vs = asc.get_all(f"/v1/apps/{app_id}/appStoreVersions?filter[platform]=IOS")
    return next(v for v in vs if v['attributes']['appStoreState'] not in ('READY_FOR_SALE', 'READY_FOR_DISTRIBUTION'))


def fix_text(s, lang):
    if not s:
        return s
    name = NAMES.get(lang[:2], 'Wendesteine')
    s = re.sub(r'(?i)\breversi\b', name, s)
    s = re.sub(r'(?i)\bothello\b', name, s)
    s = re.sub(r'\b86\b', '84', s)  # the iOS build has 84 games (Blackjack, Nain Jaune removed)
    return s


def main(mode):
    a = app()
    v = version(a['id'])
    print('app', a['id'], 'version', v['attributes']['versionString'], v['attributes']['appStoreState'])
    locs = asc.get_all(f"/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations")
    for l in locs:
        at = l['attributes']
        lang = at['locale']
        hits = {k: at.get(k) for k in ('description', 'keywords', 'promotionalText', 'whatsNew') if at.get(k) and re.search(r'(?i)reversi|othello|\b86\b', at.get(k))}
        print('loc', lang, 'reversi in', list(hits))
        if mode == 'shots':
            import os, glob
            for s in asc.get_all(f"/v1/appStoreVersionLocalizations/{l['id']}/appScreenshotSets"):
                t = s['attributes']['screenshotDisplayType']
                dev = 'iphone' if 'IPHONE' in t else 'ipad' if 'IPAD' in t else None
                files = sorted(glob.glob(f"ci/shots-lumvero/{lang}/{dev}/*.jpg")) if dev else []
                if not files:
                    print('  keep', t); continue
                for old in asc.get_all(f"/v1/appScreenshotSets/{s['id']}/appScreenshots"):
                    asc.req('DELETE', f"/v1/appScreenshots/{old['id']}")
                for p in files:
                    asc.upload_shot(s['id'], p)
                print('  replaced', t, len(files))
            continue
        if mode == 'inspect':
            for s in asc.get_all(f"/v1/appStoreVersionLocalizations/{l['id']}/appScreenshotSets"):
                for sh in asc.get_all(f"/v1/appScreenshotSets/{s['id']}/appScreenshots"):
                    ia = sh['attributes'].get('imageAsset') or {}
                    url = (ia.get('templateUrl') or '').replace('{w}', '600').replace('{h}', '1300').replace('{f}', 'png')
                    print('  shot', s['attributes']['screenshotDisplayType'], sh['attributes'].get('fileName'), url)
        elif hits:
            patch = {k: fix_text(at.get(k), lang) for k in hits}
            if 'keywords' in patch:
                kw = [k.strip() for k in patch['keywords'].split(',')]
                patch['keywords'] = ','.join(dict.fromkeys(k for k in kw if k))[:100]
            asc.req('PATCH', f"/v1/appStoreVersionLocalizations/{l['id']}", {'data': {'type': 'appStoreVersionLocalizations', 'id': l['id'], 'attributes': patch}})
            print('  fixed', list(patch))
    infos = asc.get_all(f"/v1/apps/{a['id']}/appInfos")
    info = next((i for i in infos if i['attributes'].get('appStoreState') not in ('READY_FOR_SALE', 'READY_FOR_DISTRIBUTION')), infos[0])
    for il in asc.get_all(f"/v1/appInfos/{info['id']}/appInfoLocalizations"):
        at = il['attributes']
        if re.search(r'(?i)reversi|othello', f"{at.get('name')} {at.get('subtitle')}"):
            print('appinfo', at['locale'], 'name/subtitle contain reversi:', at.get('name'), '|', at.get('subtitle'))
            if mode == 'apply':
                asc.req('PATCH', f"/v1/appInfoLocalizations/{il['id']}", {'data': {'type': 'appInfoLocalizations', 'id': il['id'], 'attributes': {
                    'name': fix_text(at.get('name'), at['locale']), 'subtitle': fix_text(at.get('subtitle'), at['locale'])}}})
    ar = asc.req('GET', f"/v1/appInfos/{info['id']}/ageRatingDeclaration")['data']
    gamb = {k: v2 for k, v2 in ar['attributes'].items() if 'amb' in k or k in ('contests', 'lootBox')}
    print('age rating gambling fields:', gamb)
    if mode == 'apply':
        attrs = {k: ('NONE' if isinstance(v2, str) else False) for k, v2 in gamb.items() if v2 not in (None, 'NONE', False)}
        if attrs:
            asc.req('PATCH', f"/v1/ageRatingDeclarations/{ar['id']}", {'data': {'type': 'ageRatingDeclarations', 'id': ar['id'], 'attributes': attrs}})
            print('age rating fixed:', attrs)
        rd = asc.req('GET', f"/v1/appStoreVersions/{v['id']}/appStoreReviewDetail", ok=(200, 404)).get('data')
        if rd:
            asc.req('PATCH', f"/v1/appStoreReviewDetails/{rd['id']}", {'data': {'type': 'appStoreReviewDetails', 'id': rd['id'], 'attributes': {'notes': NOTES}}})
            print('review notes set')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'inspect')
