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

export interface Household {
  id: string;
  organization: string;
  address: string;
  tags: string[];
  /** Decimal strings, or null when no location is saved. */
  latitude: string | null;
  longitude: string | null;
}

export interface HouseholdWrite {
  address?: string;
  tags?: string[];
  latitude?: string | null;
  longitude?: string | null;
}

export interface HouseholdStats {
  organization: string;
  total: number;
  verified: number;
  not_verified: number;
  not_visited: number;
}

export interface RationShopImportResult {
  fetched: number;
  created: number;
  skipped: number;
  dry_run: boolean;
}

export interface AadhaarHouseholdPreview {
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

export interface AadhaarMemberDetails {
  gender?: Gender;
  date_of_birth?: string;
}

export type AadhaarHouseholdImport = Omit<HouseholdWrite, "tags"> & {
  token: string;
  phone_number?: string;
  member_details?: (AadhaarMemberDetails & { index: number })[];
};

export interface HouseholdMember {
  id: string;
  name: string;
  gender: string;
  year_of_birth: number | null;
  relationship?: string | null;
}

export interface Person extends HouseholdMember {
  phone_number?: string;
  address?: string;
}

export type Gender = "male" | "female" | "transgender" | "non_binary";

export interface PersonCreate {
  name: string;
  gender: Gender;
  phone_number: string;
  age: number;
  address: string;
  geo_organization: string;
}

export interface CurrentUser {
  username: string;
  first_name?: string;
  last_name?: string;
  is_superuser?: boolean;
  organizations?: Area[];
}

export type VisitStatus = "verified" | "not_verified" | "not_visited";
