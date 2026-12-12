# Care MTM (frontend)

A field survey app for Tamil Nadu's Makkalai Thedi Maruthuvam (MTM), built as a
[Care FE](https://github.com/ohcnetwork/care_fe) plugin. It is the frontend for
the `care_tn` backend plug in [ohcnetwork/tn_mtm](https://github.com/ohcnetwork/tn_mtm).

**This is a prototype. It needs clinical, security and field review before any
real use. Everything in `demo/` is made-up data.**

![Home, area, street and household screens](docs/screens.png)

## What it does

A field worker (WHV, VHN or MLHP) doing the yearly denominator survey can:

1. Open **MTM survey** and see household totals and visit statuses across each
   assigned area and all its descendants.
2. Open a habitation or street, search by address, and filter to households
   still to visit. Return to the same search and filter after a visit.
3. Open a household and use the survey checklist to find its address, mark the
   visit status, save the phone's GPS location, and record the people who live there.
4. Link a person already registered in Care or register them from the household.
   Use **Save and add another** to record multiple people on the same visit.
5. Add a missing household by entering its address or, with lookup access,
   finding it by ration card or Aadhaar.
6. Look up a household using its 12-digit ration card number or any member's
   Aadhaar number. Review its PDS address and family members, then save a new
   household or import the members into an existing one.
7. Open a village, Gram Panchayat or habitation to import household addresses
   returned by NHM for a ration shop code. Preview the counts and confirm to
   save the households under the selected area.

Users with view access get the same screens, read only.

## What it needs

| Part | Version used |
| --- | --- |
| Care FE | 3.1.0, commit `3362288` |
| Care backend | commit `31c18d0` |
| `care_tn` plug | ohcnetwork/tn_mtm, with the household stats and PDS lookup endpoints |
| Node | 24 for Care FE. The plugin also builds on Node 22. |

Both household lookups use the configured PDS integration in the `care_tn`
backend plug. Ration shop imports use its NHM integration. A household manager
can import a shop assigned to the selected area. Superusers can import any shop.

## Run it locally

These steps use [care_scaffold](https://github.com/ohcnetwork/care_scaffold).
Do phases 1 to 3 of its `bootstrap.prompt.md` first, so the backend and Care FE
run on the ports saved in `care-scaffold.env`. `$WORKSPACE` is the scaffold
checkout.

```bash
cd "$WORKSPACE"

# 1. The two plugin repositories
git clone https://github.com/ohcnetwork/care_mtm_fe.git care_mtm_fe
git clone https://github.com/ohcnetwork/tn_mtm.git care/tn_mtm
echo "/tn_mtm/" >> care/.git/info/exclude

cat > .agent/paths.env <<EOF
PLUGIN_BE='$WORKSPACE/care/tn_mtm'
PLUGIN_FE='$WORKSPACE/care_mtm_fe'
EOF
```

Keep the backend checkout named `tn_mtm`, not `care_tn`. A folder called
`care_tn` inside the Care checkout hides the real `care_tn` package from Python,
and its management commands are then not found.

2. Register `care_tn` with the backend. Write `.agent/plugin.compose.yaml` as
   shown in bootstrap section 6.1, with `care_tn` as the name and
   `/plugins/care_tn` as the mount target. Then:

```bash
.agent/compose.sh up -d --build --wait
.agent/compose.sh exec backend python manage.py migrate
.agent/compose.sh exec backend python manage.py sync_permissions_roles

# 3. Made-up demo data: a small area tree, 2 roles, 2 users, 16 households
.agent/compose.sh exec -T backend python manage.py shell < care_mtm_fe/demo/seed_demo.py
```

4. Build and serve the plugin on the saved plugin port:

```bash
cd "$WORKSPACE/care_mtm_fe"
npm install
set -a; source ../care-scaffold.env; set +a
npm run dev
```

5. Enable it in Care FE. Put this in `.agent/frontend.env`, with the number
   from `PLUGIN_PORT`, then restart `.agent/frontend.sh`:

```text
REACT_ENABLED_APPS='ohcnetwork/care_mtm_fe@localhost:<PLUGIN_PORT>/assets/remoteEntry.js'
```

6. Open `$CARE_FE_URL/mtm` and sign in.

| User | Password | Can |
| --- | --- | --- |
| `mtm-whv` | `Ohcn@123` | View and change households in Kudikadu Colony |
| `mtm-viewer` | `Ohcn@123` | View only |

The password is the same local-only one Care's own fixtures use.

After a plugin rebuild, reload Care FE. There is no hot reload across the
plugin boundary.

## How people get to it

| Who | Entry |
| --- | --- |
| Anyone signed in | The URL `/mtm` |
| A user with a role on a government organization | The **MTM survey** tab on that organization's page. Care FE shows plugin tabs only to roles with `can_read_facility`. |
| A user inside a facility | The **MTM survey** link in the facility sidebar |

## Roles

Grant `care_tn` permissions in a Care role and assign the role on an area or any
area above it.

| Permission | In the app |
| --- | --- |
| `can_view_tn_households` | See households and their people |
| `can_manage_tn_households` | Change status, address and location, add and import households, add and remove people |
| `can_lookup_tn_households_by_aadhaar` | Look up and import PDS households by ration card or Aadhaar with household management access |

To link or register people the role also needs Care's `can_list_patients`,
`can_create_patient` and `can_write_patient`. The demo seed creates an
**MTM Field Worker** and an **MTM Viewer** role with these.

The app hides controls a user cannot use, but the backend is what enforces
access.

## Hidden sidebar links

Care FE lets a plugin hide core sidebar links. This plugin hides the ones below
because MTM field work does not use them:

`facility.queues`, `facility.resources`, `facility.billing` and its three
children, `location.beds`, `location.queues`, `service.queues`

Things to know:

- It applies to every user of the deployment once the plugin is enabled.
- The pages still open by URL. Permissions are unchanged.
- Change the list in `src/config.ts`, or build with
  `VITE_MTM_HIDDEN_NAV_ITEMS="id1,id2"`. An empty value hides nothing.
- Tabs on organization pages cannot be hidden this way. They follow role
  permissions.

## Design choices worth reviewing

- **Visit status is a tag.** `care_tn` has no status field, so the app saves the
  household tag `Address verified` or `Visited, not verified`. It keeps at most
  one of the two and leaves other tags alone. Anyone who can edit tags can
  change the status.
- **Household stats roll up across the full hierarchy.** MTM loads totals and
  visit statuses in a batch for the assigned areas on Home or the selected
  area and its displayed children on an area page. The household list on
  each area page shows the households registered directly in that area.
- **Styles follow Care UI.** Colours point at the host's tokens, so the app
  follows light, dark, high contrast and the colour vision themes. The plugin's
  stylesheet writes nothing outside its own container.
- **English only.** All text is in `public/locale/en.json` with the `mtm__`
  prefix, ready for a Tamil file beside it.

## Checks

```bash
npm test          # unit tests for status, location and form helpers
npm run build     # type-check and build

# Browser check of the whole flow, against the demo data
pip install playwright && playwright install chromium
set -a; source ../care-scaffold.env; set +a
python demo/check_flow.py
```

`check_flow.py` covers the worker flow, a view-only user, an area outside the
user's role, unknown ids, a lost connection, a server error, blocked location
access, the organization tab and the sidebar. It adds one household and one
person on each run, so run it on a demo database only.

## Known limits

- **Pending features:** resident or non resident status, ABHA, HMIS PIN and
  PICME checks, the DDHS correction lock, MTM screening, appointments.
- **No offline mode.** A lost connection shows a message and a retry button.
- **A phone number is required** to register a person, because Care requires
  it. The form says to use the family's contact number.
- **Removing a person** only unlinks them from the household. Their Care record
  stays.
- **If linking fails after a person is registered**, the app says so and asks
  the user to find the person instead of registering again.
- **No search across households.** The backend cannot filter by address or find
  a person's household.
- **A user with only an organization role has no sidebar link.** See the next
  section.

## Gaps found on the way

In Care FE 3.1.0 (reported here, not patched):

- Plugin `navItems` and `userNavItems` render only inside a facility. A field
  worker with only an organization role must use the organization tab or the
  `/mtm` URL.
- Plugin organization tabs are tied to `can_read_facility`.
- A plugin cannot choose the page a user lands on after sign in, unless the
  host is built with that page component listed in
  `REACT_MFE_REGISTERED_COMPONENTS` and the plugin overrides it.

In the care_scaffold frontend template (worked around in this repository):

- `dev.mjs` rebuilt inside one Node process. From the second build on,
  `remoteEntry.js` had an unresolved `./manifest` path and Care FE could not
  enable the app. Each build now runs in its own process.
- The template shares only React and `react-i18next` with the host, and pins an
  older `react-i18next`. The plugin then gets private copies with no host
  context. This repository shares the query client and router too, with wide
  version ranges.
- The template stylesheet writes theme variables to `:root`, which can override
  Care FE's own tokens. Here the theme is inlined and scoped.
- Module preload hints pointed at Care FE's origin and returned 404. They are
  off.
- The template's navigation link type has no `id`, which Care FE now requires.

## How this was verified

Built and run in an isolated cloud workspace, not on a laptop:

- Care backend at the commit above with `care_tn`, PostgreSQL 17 and Redis 8,
  on the scaffold's saved ports. Care FE ran from source with the plugin
  enabled through `REACT_ENABLED_APPS`.
- `npm test`: 26 tests pass. `npm run build` passes.
- `demo/check_flow.py`: 32 checks pass, twice in a row.
- Both core checkouts were unchanged at the end.

Not verified: the backend ran on the host Python there, not through the
scaffold's Docker Compose build, because that sandbox cannot build the Care
image. The Compose steps above follow the scaffold's instructions but were not
run end to end. No real device was used: location was simulated in the browser.

## Data and privacy

Use made-up data only. The demo seed never calls NHM: the NHM import in
`care_tn` needs credentials that are not set here. Do not point this prototype
at real patient records.
