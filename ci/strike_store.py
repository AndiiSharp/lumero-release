#!/usr/bin/env python3
"""Lumvero Strike store steps on top of ci/asc.py (API key auth from env). Touches only de.lumvero.strike.

  bundle                 register de.lumvero.strike (if missing)
  setup  <shotdir>       metadata, review details, screenshots (asc.cmd_setup), then the game's own age rating + release type
  age                    apply meta["ageOverrides"] only and print the declaration
  pricing                price 0 and availability only in meta["territories"]
  attach <build_nr>      wait for processing, attach build
  submit                 add version to a review submission and submit
  status                 print version, build and submission states
"""
import json, os, sys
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


def cmd_setup(shotdir):
    base.cmd_setup(shotdir)
    cmd_age()


if __name__ == "__main__":
    c, a = sys.argv[1], sys.argv[2:]
    {"bundle": cmd_bundle, "setup": cmd_setup, "age": cmd_age, "pricing": base.cmd_pricing, "attach": base.cmd_attach,
     "submit": base.cmd_submit, "status": base.cmd_status, "release": cmd_release}[c](*a)
