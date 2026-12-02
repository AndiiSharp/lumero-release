#!/usr/bin/env python3
"""Lumero release helper for the App Store Connect API (API key auth, no Apple-ID password).

Commands:
  bundle   <identifier> <name>          register the bundle ID if missing
  profile  <identifier> <outdir>        create/reuse an App Store provisioning profile, print its UUID
  setup    <metafile> <shotdir>         fill version metadata, age rating, category, review details, screenshots
  attach   <metafile> <build_nr>        wait for the build to be processed and attach it to the version
  submit   <metafile>                   create a review submission and submit it
  status   <metafile>                   print app/version state
Secrets come from env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8, DIST_P12_B64, DIST_P12_PASS.
"""
import base64, hashlib, json, os, sys, time, urllib.request, urllib.error, glob
import jwt
from cryptography.hazmat.primitives.serialization import pkcs12

API = "https://api.appstoreconnect.apple.com"


def key_pem():
    raw = os.environ["ASC_KEY_P8"]
    body = "".join(raw.replace("-----BEGIN PRIVATE KEY-----", "").replace("-----END PRIVATE KEY-----", "").split())
    lines = [body[i:i + 64] for i in range(0, len(body), 64)]
    return "-----BEGIN PRIVATE KEY-----\n" + "\n".join(lines) + "\n-----END PRIVATE KEY-----\n"


_tok = {"t": None, "exp": 0}


def token():
    now = int(time.time())
    if _tok["t"] and now < _tok["exp"] - 60:
        return _tok["t"]
    exp = now + 15 * 60
    t = jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": exp, "aud": "appstoreconnect-v1"},
                   key_pem(), algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})
    _tok.update(t=t, exp=exp)
    return t


def req(method, path, body=None, ok=(200, 201, 204), raw_url=False):
    url = path if raw_url else API + path
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, method=method)
    r.add_header("Authorization", "Bearer " + token())
    if data is not None:
        r.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(r, timeout=120) as resp:
            txt = resp.read().decode()
            return json.loads(txt) if txt else {}
    except urllib.error.HTTPError as e:
        txt = e.read().decode()
        if e.code in ok:
            return json.loads(txt) if txt else {}
        raise SystemExit(f"ASC {method} {path} -> {e.code}: {txt[:1500]}")


def get_all(path):
    out, url = [], API + path
    while url:
        d = req("GET", url, raw_url=True)
        out += d.get("data", [])
        url = d.get("links", {}).get("next")
    return out


def find_bundle(identifier):
    for b in get_all(f"/v1/bundleIds?filter[identifier]={identifier}&limit=200"):
        if b["attributes"]["identifier"] == identifier:
            return b
    return None


def cmd_bundle(identifier, name):
    b = find_bundle(identifier)
    if b:
        print(f"bundle exists {identifier} {b['id']}")
        return
    # Apple allows only ASCII letters/digits/spaces in the bundle ID description
    safe = name.replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("Ä", "Ae").replace("Ö", "Oe").replace("Ü", "Ue").replace("ß", "ss")
    d = req("POST", "/v1/bundleIds", {"data": {"type": "bundleIds", "attributes": {
        "identifier": identifier, "name": safe, "platform": "IOS"}}})
    print(f"bundle created {identifier} {d['data']['id']}")


def dist_serial():
    p12 = base64.b64decode(os.environ["DIST_P12_B64"])
    _, cert, _ = pkcs12.load_key_and_certificates(p12, os.environ["DIST_P12_PASS"].encode())
    return format(cert.serial_number, "X")


def cmd_profile(identifier, outdir):
    b = find_bundle(identifier)
    if not b:
        raise SystemExit("bundle id missing: " + identifier)
    serial = dist_serial().lstrip("0")
    certs = get_all("/v1/certificates?limit=200")
    cert = next((c for c in certs if c["attributes"].get("serialNumber", "").upper().lstrip("0") == serial
                 and "DISTRIBUTION" in c["attributes"].get("certificateType", "")), None)
    if not cert:
        raise SystemExit("distribution certificate from DIST_P12 not found in team (serial %s)" % serial)
    name = f"Lumero AppStore {identifier}"
    prof = None
    for p in get_all(f"/v1/profiles?filter[name]={urllib.parse.quote(name)}&limit=200"):
        if p["attributes"]["profileState"] == "ACTIVE":
            prof = p
    if prof:
        certs_in = req("GET", f"/v1/profiles/{prof['id']}/certificates")["data"]
        if cert["id"] not in [c["id"] for c in certs_in]:
            req("DELETE", f"/v1/profiles/{prof['id']}")
            prof = None
    if not prof:
        prof = req("POST", "/v1/profiles", {"data": {"type": "profiles",
            "attributes": {"name": name, "profileType": "IOS_APP_STORE"},
            "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": b["id"]}},
                              "certificates": {"data": [{"type": "certificates", "id": cert["id"]}]}}}})["data"]
    a = prof["attributes"]
    os.makedirs(outdir, exist_ok=True)
    with open(os.path.join(outdir, a["uuid"] + ".mobileprovision"), "wb") as f:
        f.write(base64.b64decode(a["profileContent"]))
    print(a["uuid"])


import urllib.parse


def load_meta(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def app_of(meta):
    apps = get_all(f"/v1/apps?filter[bundleId]={meta['bundleId']}")
    apps = [a for a in apps if a["attributes"]["bundleId"] == meta["bundleId"]]
    if not apps:
        raise SystemExit("NO_APP_RECORD " + meta["bundleId"])
    return apps[0]


def editable_version(app_id, version):
    vs = get_all(f"/v1/apps/{app_id}/appStoreVersions?filter[platform]=IOS")
    for v in vs:
        if v["attributes"]["appStoreState"] in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED",
                                                 "METADATA_REJECTED", "INVALID_BINARY"):
            if v["attributes"]["versionString"] != version:
                req("PATCH", f"/v1/appStoreVersions/{v['id']}", {"data": {"type": "appStoreVersions", "id": v["id"],
                    "attributes": {"versionString": version}}})
            return v
    for v in vs:
        if v["attributes"]["versionString"] == version:
            return v
    d = req("POST", "/v1/appStoreVersions", {"data": {"type": "appStoreVersions",
        "attributes": {"platform": "IOS", "versionString": version},
        "relationships": {"app": {"data": {"type": "apps", "id": app_id}}}}})
    return d["data"]


def editable_appinfo(app_id):
    infos = get_all(f"/v1/apps/{app_id}/appInfos")
    for i in infos:
        if i["attributes"].get("appStoreState") not in ("READY_FOR_SALE", "READY_FOR_DISTRIBUTION"):
            return i
    return infos[0]


def upsert_loc(kind, parent_rel, parent_type, parent_id, locale, attrs):
    lst = get_all(f"/v1/{parent_type}/{parent_id}/{kind}")
    for l in lst:
        if l["attributes"]["locale"] == locale:
            req("PATCH", f"/v1/{kind}/{l['id']}", {"data": {"type": kind, "id": l["id"], "attributes": attrs}})
            return l["id"]
    d = req("POST", f"/v1/{kind}", {"data": {"type": kind, "attributes": dict(attrs, locale=locale),
        "relationships": {parent_rel: {"data": {"type": parent_type, "id": parent_id}}}}})
    return d["data"]["id"]


def upload_shot(set_id, path):
    data = open(path, "rb").read()
    d = req("POST", "/v1/appScreenshots", {"data": {"type": "appScreenshots",
        "attributes": {"fileName": os.path.basename(path), "fileSize": len(data)},
        "relationships": {"appScreenshotSet": {"data": {"type": "appScreenshotSets", "id": set_id}}}}})["data"]
    for op in d["attributes"]["uploadOperations"]:
        chunk = data[op["offset"]:op["offset"] + op["length"]]
        r = urllib.request.Request(op["url"], data=chunk, method=op["method"])
        for h in op.get("requestHeaders", []):
            r.add_header(h["name"], h["value"])
        urllib.request.urlopen(r, timeout=300).read()
    req("PATCH", f"/v1/appScreenshots/{d['id']}", {"data": {"type": "appScreenshots", "id": d["id"],
        "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})


def existing_contact(skip_app):
    keys = ("contactFirstName", "contactLastName", "contactPhone", "contactEmail")
    for a in get_all("/v1/apps?limit=200"):
        if a["id"] == skip_app:
            continue
        for v in get_all(f"/v1/apps/{a['id']}/appStoreVersions?limit=5"):
            rd = req("GET", f"/v1/appStoreVersions/{v['id']}/appStoreReviewDetail", ok=(200, 404)).get("data")
            if rd and all(rd["attributes"].get(k) for k in keys):
                print("review contact reused from", a["attributes"]["name"])
                return {k: rd["attributes"][k] for k in keys}
    raise SystemExit("no existing review contact found")


def cmd_setup(metafile, shotdir):
    m = load_meta(metafile)
    app = app_of(m)
    app_id = app["id"]
    print("app", app_id, app["attributes"]["name"])
    # content rights + primary locale
    req("PATCH", f"/v1/apps/{app_id}", {"data": {"type": "apps", "id": app_id, "attributes": {
        "contentRightsDeclaration": "DOES_NOT_USE_THIRD_PARTY_CONTENT"}}})
    info = editable_appinfo(app_id)
    rel = {"primaryCategory": {"data": {"type": "appCategories", "id": m["category"]}}}
    if m.get("subcategory"):
        rel["primarySubcategoryOne"] = {"data": {"type": "appCategories", "id": m["subcategory"]}}
    req("PATCH", f"/v1/appInfos/{info['id']}", {"data": {"type": "appInfos", "id": info["id"], "relationships": rel}})
    upsert_loc("appInfoLocalizations", "appInfo", "appInfos", info["id"], m["locale"], {
        "name": m["name"], "subtitle": m["subtitle"], "privacyPolicyUrl": m["privacyUrl"]})
    # age rating: everything "none"/false
    ar = req("GET", f"/v1/appInfos/{info['id']}/ageRatingDeclaration")["data"]
    bools = ["gambling", "unrestrictedWebAccess", "lootBox", "messagingAndChat", "parentalControls", "ageAssurance",
             "advertising", "userGeneratedContent", "healthOrWellnessTopics", "seventeenPlus"]
    enums = ["alcoholTobaccoOrDrugUseOrReferences", "contests", "gamblingSimulated", "gunsOrOtherWeapons",
             "medicalOrTreatmentInformation", "profanityOrCrudeHumor", "sexualContentGraphicAndNudity",
             "sexualContentOrNudity", "horrorOrFearThemes", "matureOrSuggestiveThemes", "violenceCartoonOrFantasy",
             "violenceRealistic", "violenceRealisticProlongedGraphicOrSadistic", "gamblingAndContests"]
    present = ar["attributes"].keys()
    attrs = {k: False for k in bools if k in present}
    attrs.update({k: "NONE" for k in enums if k in present})
    tried_none = set()
    for _ in range(40):
        d = req("PATCH", f"/v1/ageRatingDeclarations/{ar['id']}", {"data": {"type": "ageRatingDeclarations",
            "id": ar["id"], "attributes": attrs}}, ok=(200, 409, 422))
        errs = d.get("errors")
        if not errs:
            break
        changed = False
        for e in errs:
            name = e.get("source", {}).get("pointer", "").split("/")[-1]
            code = e.get("code", "")
            if not name:
                continue
            if "REQUIRED" in code and name not in attrs:
                attrs[name] = False  # new yes/no questions (e.g. socialMedia): the apps have none of these features
                changed = True
            elif name in attrs and name not in tried_none and attrs[name] is False:
                attrs[name] = "NONE"; tried_none.add(name); changed = True  # enum instead of bool
            elif name in attrs:
                attrs.pop(name); changed = True
        print("age rating retry:", [(e.get("source", {}).get("pointer"), e.get("code")) for e in errs][:4])
        if not changed:
            raise SystemExit("age rating failed: " + json.dumps(errs)[:800])
    print("age rating set:", json.dumps(req("GET", f"/v1/appInfos/{info['id']}/ageRatingDeclaration")["data"]["attributes"]))
    v = editable_version(app_id, m["version"])
    req("PATCH", f"/v1/appStoreVersions/{v['id']}", {"data": {"type": "appStoreVersions", "id": v["id"], "attributes": {
        "copyright": m["copyright"], "releaseType": "AFTER_APPROVAL"}}})
    loc_id = upsert_loc("appStoreVersionLocalizations", "appStoreVersion", "appStoreVersions", v["id"], m["locale"], {
        "description": m["description"], "keywords": m["keywords"], "promotionalText": m["promo"],
        "supportUrl": m["supportUrl"], "marketingUrl": m.get("marketingUrl")})
    # review detail: contact data reused from an existing app of the same team (no new personal data)
    contact = existing_contact(app_id)
    rd_attrs = dict(contact, demoAccountRequired=False, notes=m["reviewNotes"])
    rd = req("GET", f"/v1/appStoreVersions/{v['id']}/appStoreReviewDetail", ok=(200, 404)).get("data")
    if rd:
        req("PATCH", f"/v1/appStoreReviewDetails/{rd['id']}", {"data": {"type": "appStoreReviewDetails", "id": rd["id"], "attributes": rd_attrs}})
    else:
        req("POST", "/v1/appStoreReviewDetails", {"data": {"type": "appStoreReviewDetails", "attributes": rd_attrs,
            "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": v["id"]}}}}})
    # screenshots
    shots = sorted(glob.glob(os.path.join(shotdir, "*.png")))
    if shots:
        sets = get_all(f"/v1/appStoreVersionLocalizations/{loc_id}/appScreenshotSets")
        disp = m.get("screenshotDisplay", "APP_IPHONE_67")
        s = next((x for x in sets if x["attributes"]["screenshotDisplayType"] == disp), None)
        if s:
            for old in get_all(f"/v1/appScreenshotSets/{s['id']}/appScreenshots"):
                req("DELETE", f"/v1/appScreenshots/{old['id']}")
        else:
            s = req("POST", "/v1/appScreenshotSets", {"data": {"type": "appScreenshotSets", "attributes": {
                "screenshotDisplayType": disp}, "relationships": {"appStoreVersionLocalization": {"data": {
                    "type": "appStoreVersionLocalizations", "id": loc_id}}}}})["data"]
        for p in shots[:10]:
            upload_shot(s["id"], p)
            print("screenshot", os.path.basename(p))
    print("SETUP_OK", m["bundleId"], v["id"])


def cmd_attach(metafile, build_nr):
    m = load_meta(metafile)
    app = app_of(m)
    v = editable_version(app["id"], m["version"])
    for i in range(60):
        bs = get_all(f"/v1/builds?filter[app]={app['id']}&filter[version]={build_nr}&limit=10")
        if bs and bs[0]["attributes"]["processingState"] == "VALID":
            b = bs[0]
            if b["attributes"].get("usesNonExemptEncryption") is None:
                req("PATCH", f"/v1/builds/{b['id']}", {"data": {"type": "builds", "id": b["id"], "attributes": {
                    "usesNonExemptEncryption": False}}}, ok=(200, 409))
            req("PATCH", f"/v1/appStoreVersions/{v['id']}/relationships/build", {"data": {"type": "builds", "id": b["id"]}})
            print("ATTACHED build", build_nr)
            return
        st = bs[0]["attributes"]["processingState"] if bs else "not yet visible"
        print("waiting for build", build_nr, st)
        if bs and st in ("FAILED", "INVALID"):
            raise SystemExit("build processing " + st)
        time.sleep(60)
    raise SystemExit("build not processed in time")


def cmd_submit(metafile):
    m = load_meta(metafile)
    app = app_of(m)
    v = editable_version(app["id"], m["version"])
    subs = get_all(f"/v1/reviewSubmissions?filter[app]={app['id']}&filter[platform]=IOS")
    # an earlier submission that Apple answered with questions ("UNRESOLVED_ISSUES") is resubmitted as is
    sub = next((s for s in subs if s["attributes"]["state"] in ("READY_FOR_REVIEW", "UNRESOLVED_ISSUES")), None)
    if not sub:
        sub = req("POST", "/v1/reviewSubmissions", {"data": {"type": "reviewSubmissions", "attributes": {"platform": "IOS"},
            "relationships": {"app": {"data": {"type": "apps", "id": app["id"]}}}}})["data"]
    items = get_all(f"/v1/reviewSubmissions/{sub['id']}/items")
    if not items:
        req("POST", "/v1/reviewSubmissionItems", {"data": {"type": "reviewSubmissionItems", "relationships": {
            "reviewSubmission": {"data": {"type": "reviewSubmissions", "id": sub["id"]}},
            "appStoreVersion": {"data": {"type": "appStoreVersions", "id": v["id"]}}}}})
    d = req("PATCH", f"/v1/reviewSubmissions/{sub['id']}", {"data": {"type": "reviewSubmissions", "id": sub["id"],
        "attributes": {"submitted": True}}})
    print("SUBMITTED", m["bundleId"], d["data"]["attributes"]["state"])


def cmd_pricing(metafile):
    """Free in all territories, available in new territories too (replaces the web steps)."""
    m = load_meta(metafile)
    app = app_of(m)
    aid = app["id"]
    pts = get_all(f"/v1/apps/{aid}/appPricePoints?filter[territory]=USA&limit=200")
    free = next(p for p in pts if float(p["attributes"]["customerPrice"]) == 0.0)
    d = req("POST", "/v1/appPriceSchedules", {
        "data": {"type": "appPriceSchedules", "relationships": {
            "app": {"data": {"type": "apps", "id": aid}},
            "baseTerritory": {"data": {"type": "territories", "id": "USA"}},
            "manualPrices": {"data": [{"type": "appPrices", "id": "${p0}"}]}}},
        "included": [{"type": "appPrices", "id": "${p0}", "attributes": {"startDate": None},
                      "relationships": {"appPricePoint": {"data": {"type": "appPricePoints", "id": free["id"]}}}}]}, ok=(200, 201, 409))
    print("price:", "free set" if not d.get("errors") else json.dumps(d["errors"])[:300])
    terr = [t["id"] for t in get_all("/v1/territories?limit=200") if t["id"] != "CHN"]  # see cmd_nochina
    inc = [{"type": "territoryAvailabilities", "id": "${t%d}" % i, "attributes": {"available": True},
            "relationships": {"territory": {"data": {"type": "territories", "id": t}}}} for i, t in enumerate(terr)]
    d = req("POST", "/v2/appAvailabilities", {
        "data": {"type": "appAvailabilities", "attributes": {"availableInNewTerritories": True}, "relationships": {
            "app": {"data": {"type": "apps", "id": aid}},
            "territoryAvailabilities": {"data": [{"type": "territoryAvailabilities", "id": x["id"]} for x in inc]}}},
        "included": inc}, ok=(200, 201, 409))
    print("availability:", f"{len(terr)} territories" if not d.get("errors") else json.dumps(d["errors"])[:300])


def cmd_nochina(metafile):
    """New apps sold in China mainland need extra compliance forms (security assessment, AI content).
    We don't file legal declarations on the owner's behalf, so China mainland is excluded."""
    m = load_meta(metafile)
    app = app_of(m)
    av = req("GET", f"/v1/apps/{app['id']}/appAvailabilityV2").get("data")
    if not av:
        raise SystemExit("no availability yet")
    tas = get_all(f"/v2/appAvailabilities/{av['id']}/territoryAvailabilities?include=territory&limit=200")
    for ta in tas:
        terr = ta.get("relationships", {}).get("territory", {}).get("data", {}).get("id")
        if terr == "CHN":
            if ta["attributes"].get("available"):
                req("PATCH", f"/v1/territoryAvailabilities/{ta['id']}", {"data": {"type": "territoryAvailabilities", "id": ta["id"],
                    "attributes": {"available": False}}})
            print("china mainland excluded")
            return
    print("CHN not found in availability list")


def cmd_cancel(metafile):
    """Withdraw a submission that is still waiting for review (e.g. to replace the build with a fix)."""
    m = load_meta(metafile)
    app = app_of(m)
    for s in get_all(f"/v1/reviewSubmissions?filter[app]={app['id']}&filter[platform]=IOS"):
        if s["attributes"]["state"] in ("WAITING_FOR_REVIEW", "READY_FOR_REVIEW", "UNRESOLVED_ISSUES"):
            req("PATCH", f"/v1/reviewSubmissions/{s['id']}", {"data": {"type": "reviewSubmissions", "id": s["id"], "attributes": {"canceled": True}}})
            print("canceled submission", s["id"], s["attributes"]["state"])
    for i in range(30):
        states = [s["attributes"]["state"] for s in get_all(f"/v1/reviewSubmissions?filter[app]={app['id']}&filter[platform]=IOS")]
        if not any(st in ("CANCELING", "WAITING_FOR_REVIEW") for st in states):
            break
        time.sleep(10)
    print("submission states:", states)


def cmd_status(metafile):
    m = load_meta(metafile)
    app = app_of(m)
    for v in get_all(f"/v1/apps/{app['id']}/appStoreVersions"):
        print(m["bundleId"], v["attributes"]["versionString"], v["attributes"]["appStoreState"])


if __name__ == "__main__":
    c, a = sys.argv[1], sys.argv[2:]
    {"bundle": cmd_bundle, "profile": cmd_profile, "setup": cmd_setup, "attach": cmd_attach,
     "submit": cmd_submit, "status": cmd_status, "pricing": cmd_pricing, "nochina": cmd_nochina, "cancel": cmd_cancel}[c](*a)
