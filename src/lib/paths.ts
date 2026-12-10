export const paths = {
  home: () => "/mtm",
  area: (areaId: string) => `/mtm/areas/${areaId}`,
  newHousehold: (areaId: string) => `/mtm/areas/${areaId}/new`,
  household: (areaId: string, householdId: string) =>
    `/mtm/areas/${areaId}/households/${householdId}`,
  addPerson: (areaId: string, householdId: string) =>
    `/mtm/areas/${areaId}/households/${householdId}/add-person`,
};
