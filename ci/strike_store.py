#!/usr/bin/env python3
"""Lumvero Strike store steps on top of ci/asc.py (API key auth from env). Touches only de.lumvero.strike.

  bundle                 register de.lumvero.strike (if missing)
  setup  <shotdir>       metadata, review details, screenshots (asc.cmd_setup), then the game's own age rating + release type
  age                    apply meta["ageOverrides"] only and print the declaration
  pricing                price 0 and availability only in meta["territories"]
  attach <build_nr>      wait for processing, attach build
  submit                 add version to a review submission and submit
  status                 print version, build and submission states
  release                release a version that is PENDING_DEVELOPER_RELEASE
  update [shotdir]       prepare an update version (whatsNew, texts, review notes, release type)
"""
import glob, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import asc
import packklar_like as base

META = os.path.join(os.path.dirname(__file__), "meta", "strike.json")
base.META = META


def meta():
    return asc.load_meta(META)


def cmd_bundle():
    asc.cmd_bundle(meta()["bundleId"], "Lumvero Strike")


def cmd_age():
    m = meta()
    app = asc.app_of(m)
    info = asc.editable_appinfo(app["id"])
    ar = asc.req("GET", f"/v1/appInfos/{info['id']}/ageRatingDeclaration")["data"]
    for k, v in m.get("ageOverrides", {}).items():
        d = asc.req("PATCH", f"/v1/ageRatingDeclarations/{ar['id']}", {"data": {"type": "ageRatingDeclarations",
            "id": ar["id"], "attributes": {k: v}}}, ok=(200, 409, 422))
        print("age", k, v, "OK" if not d.get("errors") else "ERROR " + json.dumps(d["errors"])[:600])
    got = asc.req("GET", f"/v1/appInfos/{info['id']}/ageRatingDeclaration")["data"]["attributes"]
    print("age rating now:", json.dumps(got))
    bad = [k for k, v in m.get("ageOverrides", {}).items() if got.get(k) != v]
    if bad:
        raise SystemExit("age overrides not applied: " + ", ".join(bad))
    print("app info:", json.dumps(asc.req("GET", f"/v1/appInfos/{info['id']}")["data"]["attributes"])[:600])


def cmd_release():
    """Release the version that is PENDING_DEVELOPER_RELEASE (manual release type)."""
    m = meta()
    app = asc.app_of(m)
    vs = asc.get_all(f"/v1/apps/{app['id']}/appStoreVersions?filter[platform]=IOS")
    v = next((x for x in vs if x["attributes"]["versionString"] == m["version"]
              and x["attributes"]["appStoreState"] == "PENDING_DEVELOPER_RELEASE"), None)
    if not v:
        raise SystemExit("no version %s in PENDING_DEVELOPER_RELEASE: %s" % (m["version"],
            [(x["attributes"]["versionString"], x["attributes"]["appStoreState"]) for x in vs]))
    d = asc.req("POST", "/v1/appStoreVersionReleaseRequests", {"data": {"type": "appStoreVersionReleaseRequests",
        "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": v["id"]}}}}})
    print("RELEASE_REQUESTED", m["bundleId"], m["version"], d["data"]["id"])
    now = asc.req("GET", f"/v1/appStoreVersions/{v['id']}")["data"]["attributes"]["appStoreState"]
    print("version state now:", now)


def cmd_update(shotdir="ci/shots/strike"):
    """Prepare an update (meta["version"]) of the live app: create the version if needed, texts + whatsNew,
    release type, review notes; screenshots only if the new version has none. Age rating and pricing stay as live."""
    m = meta()
    app = asc.app_of(m)
    v = asc.editable_version(app["id"], m["version"])
    print("version", m["version"], v["id"], v["attributes"].get("appStoreState"))
    asc.req("PATCH", f"/v1/appStoreVersions/{v['id']}", {"data": {"type": "appStoreVersions", "id": v["id"], "attributes": {
        "copyright": m["copyright"], "releaseType": m.get("releaseType", "AFTER_APPROVAL")}}})
    loc = asc.upsert_loc("appStoreVersionLocalizations", "appStoreVersion", "appStoreVersions", v["id"], m["locale"], {
        "description": m["description"], "keywords": m["keywords"], "promotionalText": m["promo"],
        "supportUrl": m["supportUrl"], "marketingUrl": m.get("marketingUrl"), "whatsNew": m["whatsNew"]})
    rd = asc.req("GET", f"/v1/appStoreVersions/{v['id']}/appStoreReviewDetail", ok=(200, 404)).get("data")
    if rd:
        asc.req("PATCH", f"/v1/appStoreReviewDetails/{rd['id']}", {"data": {"type": "appStoreReviewDetails", "id": rd["id"],
            "attributes": {"notes": m["reviewNotes"], "demoAccountRequired": False}}})
    else:
        attrs = dict(asc.existing_contact(None), demoAccountRequired=False, notes=m["reviewNotes"])
        asc.req("POST", "/v1/appStoreReviewDetails", {"data": {"type": "appStoreReviewDetails", "attributes": attrs,
            "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": v["id"]}}}}})
    disp = m.get("screenshotDisplay", "APP_IPHONE_67")
    sets = asc.get_all(f"/v1/appStoreVersionLocalizations/{loc}/appScreenshotSets")
    s = next((x for x in sets if x["attributes"]["screenshotDisplayType"] == disp), None)
    have = len(asc.get_all(f"/v1/appScreenshotSets/{s['id']}/appScreenshots")) if s else 0
    if not have:
        if not s:
            s = asc.req("POST", "/v1/appScreenshotSets", {"data": {"type": "appScreenshotSets", "attributes": {
                "screenshotDisplayType": disp}, "relationships": {"appStoreVersionLocalization": {"data": {
                    "type": "appStoreVersionLocalizations", "id": loc}}}}})["data"]
        for p in sorted(glob.glob(os.path.join(shotdir, "*.png")))[:10]:
            asc.upload_shot(s["id"], p)
            print("screenshot", os.path.basename(p))
    else:
        print("screenshots kept from previous version:", have)
    print("UPDATE_OK", m["bundleId"], m["version"])


def cmd_setup(shotdir):
    base.cmd_setup(shotdir)
    cmd_age()


if __name__ == "__main__":
    c, a = sys.argv[1], sys.argv[2:]
    {"bundle": cmd_bundle, "setup": cmd_setup, "age": cmd_age, "pricing": base.cmd_pricing, "attach": base.cmd_attach,
     "submit": base.cmd_submit, "status": base.cmd_status, "release": cmd_release, "update": cmd_update}[c](*a)
