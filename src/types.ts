/**
 * Narrow mirrors of the API shapes this app reads. Care FE types cannot be
 * imported across the federation boundary, so only the fields used are listed.
 */

export interface Paginated<T> {
  count: number;
  results: T[];
}

export interface AreaParent {
  id: string;
  name: string;
  parent?: AreaParent | null;
}

/** A Care government organization: a district, habitation, street and so on. */
export interface Area {
  id: string;
  name: string;
  org_type: string;
  has_children: boolean;
  metadata: {
    govt_org_type?: string;
    govt_org_children_type?: string;
  } | null;
  parent?: AreaParent | null;
  /** Only present on the detail response. */
  permissions?: string[];
}

/** A Care facility, with the user's permissions in it. */
export interface FacilityAccess {
  id: string;
  name: string;
  permissions?: string[];
}

export interface Household {
  id: string;
  /** The area the household is registered in. Its API routes use it. */
  organization: string;
  /** The facility the household belongs to, if one is linked. */
  facility: string | null;
  address: string;
  tags: string[];
  /** Decimal strings, or null when no location is saved. */
  latitude: string | null;
  longitude: string | null;
  /** PDS details, blank when the household did not come from PDS. */
  village_name: string;
  taluk_name: string;
  district_name: string;
  ration_shop_code: string;
  /** Name of the member whose PDS relationship is Family Head, if any. */
  family_head: string | null;
  /** The PDS smart card number, blank when the household has none. */
  smart_card_number: string;
  /** ISO time of the last change. */
  modified_date: string;
  updated_by: UserSummary | null;
}

export interface UserSummary {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
}

/** Household totals by visit status, for a facility. */
export interface FacilityHouseholdStats {
  total: number;
  verified: number;
  not_verified: number;
  not_visited: number;
}

/** A government area a facility can register households in. */
export interface AreaOption {
  id: string;
  /** Names repeat across panchayats, so show it with `parents`. */
  name: string;
  /** From below the facility's own area down to this area's parent. */
  parents: string[];
  /** The facility's households already in this area. */
  households: number;
}

export interface HouseholdCreate {
  /** An AreaOption id. */
  organization: string;
  address: string;
  /** Both or neither. */
  latitude?: number | null;
  longitude?: number | null;
  tags?: string[];
}

export interface HouseholdWrite {
  address?: string;
  tags?: string[];
  latitude?: string | null;
  longitude?: string | null;
}

export interface PdsHouseholdPreview {
  token: string;
  address: string;
  members: {
    name: string;
    gender: string | null;
    date_of_birth: string | null;
    phone_number: string;
    relationship: string;
  }[];
}

export interface PdsMemberDetails {
  gender?: Gender;
  date_of_birth?: string;
}

export type PdsHouseholdImport = Omit<HouseholdWrite, "tags"> & {
  token: string;
  phone_number?: string;
  member_details?: (PdsMemberDetails & { index: number })[];
};

export interface HouseholdMember extends PersonTags {
  id: string;
  name: string;
  gender: string;
  year_of_birth: number | null;
  relationship?: string | null;
  name_tamil?: string | null;
}

export interface Person extends HouseholdMember {
  phone_number?: string;
  address?: string;
}

export type Gender = "male" | "female" | "transgender" | "non_binary";

/** Care's patient create body. care_tn gives the person the household's area. */
export interface PersonCreate {
  name: string;
  gender: Gender;
  phone_number: string;
  age: number;
  address: string;
}

export interface CurrentUser {
  username: string;
  first_name?: string;
  last_name?: string;
  is_superuser?: boolean;
  organizations?: Area[];
}

export type VisitStatus = "verified" | "not_verified" | "not_visited";

export interface QuestionnaireSummary {
  id: string;
  slug: string;
  title: string;
}

/** A person whose primary facility is the HSC, from care_tn's people list. */
export interface PersonLink extends PersonTags {
  id: string;
  patient: {
    id: string;
    name: string;
    gender: string;
    year_of_birth: number | null;
  };
  facility: string;
}

/** A person's tags as Care's patient API renders them. Older care_tn
 * versions leave them out, and then a person shows no tags. */
export interface PersonTags {
  instance_tags?: TagConfig[];
  /** Tags of the household's facility, or of the person's primary facility. */
  facility_tags?: TagConfig[];
}

/** The parent chain Care sends with a tag: `{}` or absent at the top. */
export interface TagParent {
  id?: string;
  display?: string;
  parent?: TagParent | null;
}

/** A Care tag config, from Care's tag config API or set on a person. */
export interface TagConfig {
  id: string;
  display: string;
  description?: string | null;
  /** `color` is the colour an admin set in Care, as a hex string. */
  metadata?: { color?: string | null; icon?: string | null } | null;
  parent?: TagParent | null;
  /** On a tag set on a person: when it stops applying. */
  expiry?: string;
  expired?: boolean;
}

export interface TagOption extends TagConfig {
  /** A group: its children are the tags staff pick. */
  has_children?: boolean;
}

export type PeopleOrdering = "-modified_date" | "-created_date";

export interface IdentifierConfig {
  id: string;
  config: { system: string; display: string };
}

export interface PeopleFilters {
  name?: string;
  /** Searched together: an identifier config id and its value. */
  identifierConfig?: string;
  identifier?: string;
  /** Tag ids. */
  tags: string[];
  tagsBehavior: "any" | "all";
  ordering: PeopleOrdering;
}
