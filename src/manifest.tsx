import { ClipboardList } from "lucide-react";
import { type ComponentType, type ReactNode, Suspense, lazy } from "react";

import { HIDDEN_NAV_ITEMS, PLUGIN_SLUG } from "./config";

// Keep this module small: Care FE loads it on every page, for every user.
const Home = lazy(() => import("./pages/Home"));
const AreaPage = lazy(() => import("./pages/AreaPage"));
const NewHouseholdPage = lazy(() => import("./pages/NewHouseholdPage"));
const HouseholdPage = lazy(() => import("./pages/HouseholdPage"));
const AddPersonPage = lazy(() => import("./pages/AddPersonPage"));
const OrganizationTab = lazy(() => import("./components/OrganizationTab"));

/**
 * Mirrors of the host contract in care_fe/src/pluginTypes.ts (Care FE 3.1.0).
 * Care FE types cannot be imported across the federation boundary.
 */
interface NavigationLink {
  /** Starts with the plugin name so it cannot clash with core or other apps. */
  id: string;
  name: string;
  url: string;
  icon?: ReactNode;
}

interface OrganizationTabDefinition {
  name: string;
  slug: string;
  icon: ReactNode;
  component: ComponentType<{ contextId: string; navOrganizationId?: string }>;
}

interface Manifest {
  plugin: string;
  routes: Record<string, (params: Record<string, string>) => ReactNode>;
  extends: readonly string[];
  components: Record<string, never>;
  navItems: NavigationLink[];
  hiddenNavItems: readonly string[];
  organizationTabs: OrganizationTabDefinition[];
}

const page = (node: ReactNode) => <Suspense fallback={null}>{node}</Suspense>;

// Rendered by the host outside the plugin's scoped styles, so sized inline.
const icon = <ClipboardList size={16} aria-hidden="true" />;

const manifest: Manifest = {
  plugin: PLUGIN_SLUG,
  routes: {
    "/mtm": () => page(<Home />),
    "/mtm/areas/:areaId": ({ areaId }) => page(<AreaPage areaId={areaId} />),
    "/mtm/areas/:areaId/new": ({ areaId }) =>
      page(<NewHouseholdPage key={areaId} areaId={areaId} />),
    "/mtm/areas/:areaId/households/:householdId": ({ areaId, householdId }) =>
      page(
        <HouseholdPage
          key={`${areaId}/${householdId}`}
          areaId={areaId}
          householdId={householdId}
        />,
      ),
    "/mtm/areas/:areaId/households/:householdId/add-person": ({
      areaId,
      householdId,
    }) =>
      page(
        <AddPersonPage
          key={`${areaId}/${householdId}`}
          areaId={areaId}
          householdId={householdId}
        />,
      ),
    // The facility sidebar link below resolves to this path.
    "/facility/:facilityId/mtm": () => page(<Home />),
  },
  extends: [],
  components: {},
  // Facility sidebar. Care FE prefixes the url with /facility/<id>/.
  navItems: [
    { id: `${PLUGIN_SLUG}.survey`, name: "MTM survey", url: "mtm", icon },
  ],
  hiddenNavItems: HIDDEN_NAV_ITEMS,
  // A tab on government organization pages, for users with no facility.
  organizationTabs: [
    {
      name: "MTM survey",
      slug: "mtm",
      icon,
      component: (props) => page(<OrganizationTab {...props} />),
    },
  ],
};

export default manifest;
