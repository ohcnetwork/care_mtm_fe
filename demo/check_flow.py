"""Browser check of the MTM survey flow inside Care FE.

Runs against a local stack that has the demo data from seed_demo.py. It makes
one new household and one new person on each run, so use it on a demo database
only. It can be run again without a reset.

    pip install playwright && playwright install chromium
    source care-scaffold.env
    python care_mtm_fe/demo/check_flow.py

Reads CARE_API_URL, CARE_FE_URL and PLUGIN_PORT from the environment. Set
SHOTS to a folder to keep screenshots.
"""

import asyncio
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

from playwright.async_api import async_playwright

API = os.environ.get("CARE_API_URL", "http://localhost:9000").rstrip("/")
FE = os.environ.get("CARE_FE_URL", "http://localhost:4000").rstrip("/")
PLUGIN = f"http://localhost:{os.environ.get('PLUGIN_PORT', '4173')}"
SHOTS = os.environ.get("SHOTS")
PASSWORD = "Ohcn@123"
STAMP = time.strftime("%H%M%S")
MISSING = "00000000-0000-4000-8000-000000000000"
VERIFIED = "Address verified"
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" :: {detail}" if detail else ""), flush=True)


def login(username):
    request = urllib.request.Request(
        f"{API}/api/v1/auth/login/",
        data=json.dumps({"username": username, "password": PASSWORD}).encode(),
        headers={"Content-Type": "application/json"},
    )
    return json.load(urllib.request.urlopen(request))


def get(token, path, **query):
    url = f"{API}{path}"
    if query:
        url += "?" + urllib.parse.urlencode(query)
    request = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    return json.load(urllib.request.urlopen(request))


def household_stats(token, area_ids):
    request = urllib.request.Request(
        f"{API}/api/care_tn/households/stats/",
        data=json.dumps({"organization_ids": area_ids}).encode(),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    results = json.load(urllib.request.urlopen(request))["results"]
    return {row["organization"]: row for row in results}


async def open_as(browser, username, *, location=True, mobile=True):
    tokens = login(username)
    context = await browser.new_context(
        viewport={"width": 390, "height": 844} if mobile else {"width": 1280, "height": 900},
        geolocation={"latitude": 11.7483, "longitude": 79.7717} if location else None,
        permissions=["geolocation"] if location else [],
    )
    await context.add_init_script(
        f"localStorage.setItem('care_access_token', {json.dumps(tokens['access'])});"
        f"localStorage.setItem('care_refresh_token', {json.dumps(tokens['refresh'])});"
    )
    page = await context.new_page()
    page.problems = []
    page.on("pageerror", lambda error: page.problems.append(str(error)))
    page.on(
        "console",
        lambda message: page.problems.append(message.text)
        if message.type == "error" and "Failed to load resource" not in message.text
        else None,
    )
    return context, page


async def shot(page, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        await page.screenshot(path=os.path.join(SHOTS, f"{name}.png"), full_page=True)


async def body(page):
    return await page.inner_text("body")


async def sidebar(browser, username, facility, *, without_plugin):
    context, page = await open_as(browser, username, mobile=False)
    if without_plugin:
        await page.route(f"{PLUGIN}/**", lambda route: route.abort())
    await page.goto(f"{FE}/facility/{facility}/overview", wait_until="networkidle")
    await page.wait_for_timeout(4000)
    text = await page.evaluate(
        "(document.querySelector(\"[data-slot='sidebar']\") || document.body).innerText"
    )
    if not without_plugin:
        await shot(page, "facility-sidebar")
    await context.close()
    return {line.strip() for line in text.split("\n") if line.strip()}


async def main():
    worker = login("mtm-whv")["access"]
    me = get(worker, "/api/v1/users/getcurrentuser/")
    area = next(o for o in me["organizations"] if o["name"] == "Kudikadu Colony")
    streets = get(worker, "/api/v1/organization/", parent=area["id"], limit=100)["results"]
    street = next(s for s in streets if s["name"] == "Mariamman Koil Street")
    other = get(worker, "/api/v1/organization/", name="Kamarajar Street", org_type="govt")["results"][0]
    seeded = next(
        h
        for h in get(worker, f"/api/care_tn/organizations/{street['id']}/households/", limit=100)["results"]
        if "No. 12," in h["address"]
    )
    area_ids = [area["id"], *[s["id"] for s in streets]]
    stats = household_stats(worker, area_ids)
    verified, total = stats[area["id"]]["verified"], stats[area["id"]]["total"]
    street_verified = stats[street["id"]]["verified"]
    street_total = stats[street["id"]]["total"]
    address = f"Check {STAMP}, Mariamman Koil Street, Kudikadu Colony"
    person = f"Check Person {STAMP}"

    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()

        # ---- field worker ----
        context, page = await open_as(browser, "mtm-whv")
        stats_requests = []

        def track_stats_request(request):
            if (
                request.method == "POST"
                and urllib.parse.urlsplit(request.url).path == "/api/care_tn/households/stats/"
            ):
                stats_requests.append(set(request.post_data_json["organization_ids"]))

        page.on("request", track_stats_request)
        await page.goto(f"{FE}/mtm", wait_until="networkidle")
        await page.wait_for_selector(f"text={verified} of {total} households verified", timeout=60000)
        text = await body(page)
        check("home lists the assigned area with its counts", "Kudikadu Colony" in text)
        check(
            "home batches the assigned areas into one stats request",
            stats_requests == [
                {o["id"] for o in me["organizations"] if o["org_type"] == "govt"}
            ],
        )
        check("home greets the signed-in user", "Hello, Selvi M" in text)
        check("text is translated", "mtm__" not in text)
        check("page is inside the scoped container", await page.locator(".care-mtm-container").count() > 0)
        await shot(page, "home")

        stats_requests.clear()
        await page.click("text=Kudikadu Colony")
        await page.wait_for_selector("text=Areas in Kudikadu Colony")
        await page.wait_for_selector(f"text={street_verified} of {street_total} households verified")
        text = await body(page)
        check("area lists its streets with counts", all(s["name"] in text for s in streets))
        check("area batches its own and its street stats", stats_requests == [set(area_ids)])
        check(
            "area shows rolled-up totals and a separate direct household list",
            all(
                label in text
                for label in [
                    "Household stats including all child areas",
                    f"{verified} of {total} households verified",
                    f"{stats[area['id']]['not_verified']} visited, not verified",
                    f"{stats[area['id']]['not_visited']} not visited",
                    f"Households registered directly in {area['name']}",
                ]
            ),
        )
        await shot(page, "area")

        await page.click("text=Mariamman Koil Street")
        await page.wait_for_selector("text=Households in Mariamman Koil Street")
        await page.wait_for_selector("ul a[href*='/households/']")
        check("moving between pages does not reload", f"/mtm/areas/{street['id']}" in page.url)
        rows = "ul a[href*='/households/']"
        filters = page.get_by_role("group", name="Show households")
        await filters.get_by_role("button", name="Verified", exact=True).click()
        await page.wait_for_function(
            f"document.querySelectorAll(\"{rows}\").length === {min(street_verified, 20)}"
        )
        check("status filter shows only verified households", True)
        await filters.get_by_role("button", name="All").click()
        search = page.get_by_role("searchbox", name="Search by address")
        await search.fill("Placeholder with no household match")
        await search.press("Enter")
        await page.get_by_text("No households match this address.").wait_for()
        await page.get_by_role("button", name="Clear address search").click()
        await page.wait_for_selector(rows)
        check("address search can be cleared", await search.input_value() == "")
        await shot(page, "street")

        await page.get_by_role("link", name="Add new household").click()
        await page.get_by_role("button", name="Add new household").click()
        check("new household needs an address", "Enter the address" in await body(page))
        await page.fill("#mtm-new-address", address)
        await page.get_by_role("button", name="Get location").click()
        await page.wait_for_selector("text=11.748300, 79.771700")
        await shot(page, "new-household")
        await page.get_by_role("button", name="Add new household").click()
        await page.wait_for_selector("text=Visit status")
        text = await body(page)
        check("new household is saved with its location", address in text and "11.748300, 79.771700" in text)
        check("new household starts as not visited", "Not visited yet." in text)

        status = page.get_by_role("group", name="Visit status")
        await status.get_by_role("button", name=VERIFIED).click()
        await page.get_by_text("Visit status saved", exact=True).wait_for()
        check(
            "marking the address verified saves",
            await status.get_by_role("button", name=VERIFIED).get_attribute("aria-pressed") == "true",
        )
        check("saved location has a maps link", await page.get_by_role("link", name="Open in maps").count() == 1)

        await page.get_by_role("link", name="Add a person").click()
        await page.fill("#mtm-find", "k")
        await page.get_by_role("button", name="Search", exact=True).click()
        check("search needs two letters", "Type at least 2 letters" in await body(page))
        await page.fill("#mtm-find", "kavitha")
        await page.get_by_role("button", name="Search", exact=True).click()
        await page.wait_for_selector("text=Kavitha P")
        await shot(page, "find-person")
        await page.get_by_role("button", name="Add Kavitha P").click()
        await page.wait_for_selector("text=Visit status")
        await page.wait_for_selector("text=Kavitha P")
        check("a person already in Care is linked", True)

        await page.get_by_role("link", name="Add a person").click()
        await page.get_by_role("button", name="New person").click()
        await page.get_by_role("button", name="Register and add").click()
        text = await body(page)
        check(
            "empty new person form shows each error",
            all(
                message in text
                for message in [
                    "Enter the name",
                    "Choose a gender",
                    "Enter an age from 0 to 120",
                    "Enter a ten digit mobile number",
                ]
            ),
        )
        await page.fill("#mtm-name", person)
        await page.select_option("#mtm-gender", "male")
        await page.fill("#mtm-age", "41")
        await page.fill("#mtm-phone", "90000 00150")
        await shot(page, "new-person")
        await page.get_by_role("button", name="Save and add another").click()
        await page.get_by_text(f"{person} added to this household.").wait_for()
        check("adding another person clears the form", await page.input_value("#mtm-name") == "")
        await page.get_by_role("button", name="Done adding people").click()
        await page.wait_for_selector("text=Visit status")
        await page.wait_for_selector(f"text={person}")
        check("a new person is registered and linked", "Male · 41 years" in await body(page))
        await shot(page, "household")

        await page.get_by_role("button", name=f"Remove {person}").click()
        await page.wait_for_selector("text=Their Care record is kept.")
        await page.get_by_role("button", name="Remove", exact=True).click()
        await page.wait_for_function(f"!document.body.innerText.includes({json.dumps(person)})")
        check("removing a person asks first, then unlinks", "Kavitha P" in await body(page))

        await page.get_by_role("button", name="Edit").click()
        await page.fill("#mtm-address", "")
        check(
            "an empty address cannot be saved",
            "Enter the address" in await body(page)
            and await page.get_by_role("button", name="Save").is_disabled(),
        )
        await page.fill("#mtm-address", address + " (edited)")
        await page.get_by_role("button", name="Save").click()
        await page.wait_for_selector(f"text={address} (edited)")
        check("an address edit is saved", True)

        await page.goto(f"{FE}/mtm", wait_until="networkidle")
        await page.wait_for_selector(
            f"text={verified + 1} of {total + 1} households verified", timeout=30000
        )
        check("home counts include the new verified household", True)

        # ---- failure states ----
        await page.goto(f"{FE}/mtm/areas/{other['id']}", wait_until="networkidle")
        await page.wait_for_selector("text=You do not have household access in this area.")
        check("an area outside the role shows no access", "Add new household" not in await body(page))
        await shot(page, "no-access")

        not_found = "text=This was not found. It may have been removed."
        await page.goto(f"{FE}/mtm/areas/{street['id']}/households/{MISSING}", wait_until="networkidle")
        await page.wait_for_selector(not_found)
        await page.goto(f"{FE}/mtm/areas/{MISSING}", wait_until="networkidle")
        await page.wait_for_selector(not_found)
        check("unknown household and area show not found", True)

        await page.route("**/api/care_tn/**", lambda route: route.abort())
        await page.goto(f"{FE}/mtm/areas/{street['id']}", wait_until="domcontentloaded")
        await page.wait_for_selector("text=Could not reach the server", timeout=40000)
        await page.unroute("**/api/care_tn/**")
        await page.get_by_role("button", name="Try again").first.click()
        await page.wait_for_selector("text=No. 12, Mariamman Koil Street", timeout=30000)
        check("a lost connection shows a message and retry recovers", True)

        await page.route(
            "**/api/care_tn/**",
            lambda route: route.fulfill(status=500, body="<h1>Server Error</h1>", content_type="text/html"),
        )
        await page.goto(f"{FE}/mtm/areas/{street['id']}", wait_until="domcontentloaded")
        await page.wait_for_selector("text=Something went wrong on the server", timeout=40000)
        await page.unroute("**/api/care_tn/**")
        check("a server error page does not break the screen", True)
        check("no unexpected console errors", not page.problems, " | ".join(page.problems[:3])[:400])
        await context.close()

        # ---- location permission blocked ----
        context, page = await open_as(browser, "mtm-whv", location=False)
        await page.goto(f"{FE}/mtm/areas/{street['id']}/households/{seeded['id']}", wait_until="networkidle")
        await page.get_by_role("button", name=re.compile("location$")).click()
        await page.wait_for_selector("text=Location access is blocked", timeout=30000)
        check("blocked location access explains what to do", True)
        await context.close()

        # ---- view-only user ----
        context, page = await open_as(browser, "mtm-viewer")
        await page.goto(f"{FE}/mtm/areas/{street['id']}", wait_until="networkidle")
        await page.wait_for_selector("text=No. 12, Mariamman Koil Street")
        check("viewer sees households but no add button", await page.get_by_role("link", name="Add new household").count() == 0)
        await page.goto(f"{FE}/mtm/areas/{street['id']}/households/{seeded['id']}", wait_until="networkidle")
        await page.wait_for_selector("text=You can view this household but cannot change it.")
        await page.wait_for_selector("text=Murugan K")
        text = await body(page)
        check(
            "viewer gets a read-only household",
            await page.get_by_role("group", name="Visit status").get_by_role("button", name=VERIFIED).is_disabled()
            and "Edit" not in text
            and "Add a person" not in text,
        )
        await shot(page, "view-only")
        cannot = "text=You can view households in this area but cannot change them."
        await page.goto(f"{FE}/mtm/areas/{street['id']}/new", wait_until="networkidle")
        await page.wait_for_selector(cannot)
        await page.goto(
            f"{FE}/mtm/areas/{street['id']}/households/{seeded['id']}/add-person", wait_until="networkidle"
        )
        await page.wait_for_selector(cannot)
        check("viewer cannot open the add forms by URL", await page.locator("input, textarea").count() == 0)
        await context.close()

        # ---- organization tab, desktop and dark ----
        context, page = await open_as(browser, "mtm-whv", mobile=False)
        await page.goto(f"{FE}/organization/{area['id']}/mtm", wait_until="networkidle")
        await page.wait_for_selector("text=Areas in Kudikadu Colony", timeout=60000)
        check("organization page has an MTM survey tab", "MTM survey" in await body(page))
        await shot(page, "organization-tab")
        await page.goto(f"{FE}/mtm/areas/{street['id']}/households/{seeded['id']}", wait_until="networkidle")
        await page.wait_for_selector("text=Murugan K")
        await page.evaluate("document.documentElement.classList.add('dark')")
        await page.wait_for_timeout(300)
        await shot(page, "household-dark")
        await context.close()

        # ---- facility sidebar ----
        admin = login("care-fac-admin")["access"]
        facility = get(admin, "/api/v1/users/getcurrentuser/")["facilities"][0]["id"]
        before = await sidebar(browser, "care-fac-admin", facility, without_plugin=True)
        after = await sidebar(browser, "care-fac-admin", facility, without_plugin=False)
        check("facility sidebar gains the MTM survey link", after - before == {"MTM survey"}, str(sorted(after - before)))
        check(
            "facility sidebar hides queues, resources and billing",
            before - after == {"Queues", "Resource", "Billing"},
            str(sorted(before - after)),
        )

        await browser.close()

    failed = results.count(False)
    print(f"\n{len(results) - failed} passed, {failed} failed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
