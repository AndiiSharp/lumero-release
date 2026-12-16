#!/usr/bin/env python3
"""Lumvero Passt rein store steps on top of ci/asc.py (API key auth from env). Touches only com.lumvero.passtrein.

  bundle                 register com.lumvero.passtrein (if missing)
  setup  <shotdir>       metadata, age rating, review details, screenshots (asc.cmd_setup) + release type MANUAL
  pricing                price 0 and availability only in meta["territories"]
  attach <build_nr>      wait for processing, attach build
  submit                 add version to a review submission and submit
  release                release an approved version (PENDING_DEVELOPER_RELEASE)
  status                 print version, build and submission states
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import asc

META = os.path.join(os.path.dirname(__file__), "meta", "passtrein.json")


def meta():
    return asc.load_meta(META)


def cmd_bundle():
    asc.cmd_bundle(meta()["bundleId"], "Lumvero Passt rein")


def cmd_setup(shotdir):
    m = meta()
    asc.cmd_setup(META, shotdir)
    app = asc.app_of(m)
    v = asc.editable_version(app["id"], m["version"])
    asc.req("PATCH", f"/v1/appStoreVersions/{v['id']}", {"data": {"type": "appStoreVersions", "id": v["id"], "attributes": {
        "releaseType": m.get("releaseType", "MANUAL")}}})
    print("releaseType", m.get("releaseType", "MANUAL"))


def cmd_pricing():
    m = meta()
    aid = asc.app_of(m)["id"]
    pts = asc.get_all(f"/v1/apps/{aid}/appPricePoints?filter[territory]=DEU&limit=200")
    free = next(p for p in pts if float(p["attributes"]["customerPrice"]) == 0.0)
    d = asc.req("POST", "/v1/appPriceSchedules", {
        "data": {"type": "appPriceSchedules", "relationships": {
            "app": {"data": {"type": "apps", "id": aid}},
            "baseTerritory": {"data": {"type": "territories", "id": "DEU"}},
            "manualPrices": {"data": [{"type": "appPrices", "id": "${p0}"}]}}},
        "included": [{"type": "appPrices", "id": "${p0}", "attributes": {"startDate": None},
                      "relationships": {"appPricePoint": {"data": {"type": "appPricePoints", "id": free["id"]}}}}]}, ok=(200, 201, 409))
    print("price:", "free (base DEU)" if not d.get("errors") else json.dumps(d["errors"])[:400])
    terr = m["territories"]
    allt = [t["id"] for t in asc.get_all("/v1/territories?limit=200")]  # API needs every territory, true or false
    inc = [{"type": "territoryAvailabilities", "id": "${t%d}" % i, "attributes": {"available": t in terr},
            "relationships": {"territory": {"data": {"type": "territories", "id": t}}}} for i, t in enumerate(allt)]
    d = asc.req("POST", "/v2/appAvailabilities", {
        "data": {"type": "appAvailabilities", "attributes": {"availableInNewTerritories": False}, "relationships": {
            "app": {"data": {"type": "apps", "id": aid}},
            "territoryAvailabilities": {"data": [{"type": "territoryAvailabilities", "id": x["id"]} for x in inc]}}},
        "included": inc}, ok=(200, 201, 409, 422))
    print("availability:", terr if not d.get("errors") else json.dumps(d["errors"])[:600])
    print_availability(aid)


def print_availability(aid):
    d = asc.req("GET", f"/v1/apps/{aid}/appAvailabilityV2", ok=(200, 404))
    if not d.get("data"):
        print("availability now: none set"); return
    av = d["data"]
    ta = asc.get_all(f"/v2/appAvailabilities/{av['id']}/territoryAvailabilities?include=territory&limit=200")
    on = sorted(x["relationships"]["territory"]["data"]["id"] for x in ta if x["attributes"].get("available"))
    print("availability now:", len(on), "territories:", on[:40], "newTerritories:", av["attributes"].get("availableInNewTerritories"))


def cmd_attach(build_nr):
    asc.cmd_attach(META, build_nr)


def cmd_submit():
    asc.cmd_submit(META)


def cmd_release():
    m = meta()
    app = asc.app_of(m)
    vs = [v for v in asc.get_all(f"/v1/apps/{app['id']}/appStoreVersions?filter[platform]=IOS")
          if v["attributes"]["versionString"] == m["version"]]
    if not vs:
        raise SystemExit("version %s not found" % m["version"])
    v = vs[0]
    state = v["attributes"]["appStoreState"]
    if state != "PENDING_DEVELOPER_RELEASE":
        raise SystemExit("not releasable, state %s" % state)
    d = asc.req("POST", "/v1/appStoreVersionReleaseRequests", {"data": {"type": "appStoreVersionReleaseRequests",
        "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": v["id"]}}}}}, ok=(200, 201, 409, 422))
    if d.get("errors"):
        raise SystemExit("release failed: " + json.dumps(d["errors"])[:600])
    print("release requested for", m["version"])


def cmd_status():
    m = meta()
    app = asc.app_of(m)
    print("app", app["id"], app["attributes"]["name"], m["bundleId"])
    for v in asc.get_all(f"/v1/apps/{app['id']}/appStoreVersions"):
        a = v["attributes"]
        b = asc.req("GET", f"/v1/appStoreVersions/{v['id']}/build", ok=(200, 404)).get("data")
        print("version", a["versionString"], a["appStoreState"], "releaseType", a.get("releaseType"),
              "build", b["attributes"]["version"] if b else None)
    for b in asc.get_all(f"/v1/builds?filter[app]={app['id']}&limit=20"):
        print("build", b["attributes"]["version"], b["attributes"]["processingState"], b["attributes"].get("uploadedDate"))
    for s in asc.get_all(f"/v1/reviewSubmissions?filter[app]={app['id']}&filter[platform]=IOS"):
        print("submission", s["id"], s["attributes"]["state"], s["attributes"].get("submittedDate"))
    print_availability(app["id"])


if __name__ == "__main__":
    c, a = sys.argv[1], sys.argv[2:]
    {"bundle": cmd_bundle, "setup": cmd_setup, "pricing": cmd_pricing, "attach": cmd_attach,
     "submit": cmd_submit, "release": cmd_release, "status": cmd_status}[c](*a)
