import { type ReactNode, Suspense } from "react";

import { HIDDEN_NAV_ITEMS, PLUGIN_SLUG } from "./config";
import { lazyPage } from "./lib/lazyPage";
import { HouseholdsNavIcon, PeopleNavIcon } from "./components/NavIcons";

// Keep this module small: Care FE loads it on every page, for every user.
const HouseholdsPage = lazyPage(() => import("./pages/HouseholdsPage"));
const HouseholdPage = lazyPage(() => import("./pages/HouseholdPage"));
const NewHouseholdPage = lazyPage(() => import("./pages/NewHouseholdPage"));
const AddPersonPage = lazyPage(() => import("./pages/AddPersonPage"));
const PeoplePage = lazyPage(() => import("./pages/PeoplePage"));

/**
 * Mirrors of the host contract in care_fe/src/pluginTypes.ts (Care FE 3.1.0).
 * Care FE types cannot be imported across the federation boundary.
 */
interface NavigationLink {
  /** Starts with the plugin name so it cannot clash with core or other apps. */
  id: string;
  /** Starts a sidebar section with this label before the link. */
  section?: string | null;
  name: string;
  url: string;
  icon?: ReactNode;
}

type Route = (params: Record<string, string>) => ReactNode;

interface Manifest {
  plugin: string;
  routes: Record<string, Route>;
  extends: readonly string[];
  components: Record<string, never>;
  navItems: NavigationLink[];
  hiddenNavItems: readonly string[];
}

const page = (node: ReactNode) => <Suspense fallback={null}>{node}</Suspense>;

// Keep in step with lib/paths.ts.
const BASE = "/facility/:facilityId/mtm/households";
const PEOPLE = "/facility/:facilityId/mtm/people";

const manifest: Manifest = {
  plugin: PLUGIN_SLUG,
  // Under a facility, so Care FE keeps its sidebar on screen.
  routes: {
    [PEOPLE]: ({ facilityId }) =>
      page(<PeoplePage key={facilityId} facilityId={facilityId} />),
    [BASE]: ({ facilityId }) =>
      page(<HouseholdsPage key={facilityId} facilityId={facilityId} />),
    // A household's routes have two segments after BASE, so "new" is never
    // read as an area id.
    [`${BASE}/new`]: ({ facilityId }) =>
      page(<NewHouseholdPage key={facilityId} facilityId={facilityId} />),
    [`${BASE}/:areaId/:householdId`]: ({ areaId, householdId }) =>
      page(
        <HouseholdPage
          key={`${areaId}/${householdId}`}
          areaId={areaId}
          householdId={householdId}
        />,
      ),
    [`${BASE}/:areaId/:householdId/add-person`]: ({ areaId, householdId }) =>
      page(
        <AddPersonPage
          key={`${areaId}/${householdId}`}
          areaId={areaId}
          householdId={householdId}
        />,
      ),
  },
  extends: [],
  components: {},
  // Facility sidebar. Care FE prefixes the url with /facility/<id>/.
  navItems: [
    {
      id: `${PLUGIN_SLUG}.households`,
      section: "MTM survey",
      name: "Households",
      url: "mtm/households",
      icon: <HouseholdsNavIcon />,
    },
    {
      id: `${PLUGIN_SLUG}.people`,
      name: "People",
      url: "mtm/people",
      icon: <PeopleNavIcon />,
    },
  ],
  hiddenNavItems: HIDDEN_NAV_ITEMS,
};

export default manifest;
