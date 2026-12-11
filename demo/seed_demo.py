"""Seed made-up MTM demo data into a local Care database.

Everything here is synthetic: the people, phone numbers and households are
invented. Run it only against a local development stack.

    .agent/compose.sh exec -T backend python manage.py shell < care_mtm_fe/demo/seed_demo.py

It is safe to run more than once. It needs the care_tn plug (ohcnetwork/tn_mtm)
to be registered and migrated.
"""

import csv
import tempfile
from pathlib import Path

from care.emr.models import Organization
from care.emr.models.organization import OrganizationUser
from care.emr.models.patient import Patient
from care.security.models import PermissionModel, RoleModel, RolePermission
from care.users.models import User
from care_tn.geography import CSV_FIELDS
from care_tn.models import Household, HouseholdTag, normalize_household_tag
from django.core.management import call_command
from django.db import transaction

DEMO_PASSWORD = "Ohcn@123"  # same local-only password as Care's own fixtures
VERIFIED = "Address verified"
NOT_VERIFIED = "Visited, not verified"

GEOGRAPHY = [
    ("tn", "", "Tamil Nadu", "state"),
    ("demo:d1", "tn", "Cuddalore", "district"),
    ("demo:b1", "demo:d1", "Cuddalore Block Panchayat", "block_panchayat"),
    ("demo:vp1", "demo:b1", "Kudikadu", "grama_panchayat"),
    ("demo:h1", "demo:vp1", "Kudikadu Colony", "habitation"),
    ("demo:s1", "demo:h1", "Mariamman Koil Street", "street"),
    ("demo:s2", "demo:h1", "Pillaiyar Koil Street", "street"),
    ("demo:s3", "demo:h1", "School Street", "street"),
    ("demo:h2", "demo:vp1", "Pachaiyankuppam", "habitation"),
    ("demo:s4", "demo:h2", "Kamarajar Street", "street"),
]

ROLES = {
    "MTM Field Worker": [
        "can_view_tn_households",
        "can_manage_tn_households",
        "can_lookup_tn_households_by_aadhaar",
        "can_view_organization",
        "can_read_facility",
        "can_list_patients",
        "can_create_patient",
        "can_write_patient",
    ],
    "MTM Viewer": [
        "can_view_tn_households",
        "can_view_organization",
        "can_read_facility",
        "can_list_patients",
    ],
}

# username, first name, last name, gender, role, area key
USERS = [
    ("mtm-whv", "Selvi", "M", "female", "MTM Field Worker", "demo:h1"),
    ("mtm-viewer", "Meena", "R", "female", "MTM Viewer", "demo:h1"),
]

# street key -> households: (door, status tag, (lat, lng), members)
# member: (name, gender, year of birth)
HOUSEHOLDS = {
    "demo:s1": [
        ("12", VERIFIED, ("11.748200", "79.771600"), [
            ("Murugan K", "male", 1978), ("Selvi M", "female", 1982),
            ("Arun M", "male", 2004), ("Divya M", "female", 2009),
        ]),
        ("14", VERIFIED, ("11.748260", "79.771710"), [
            ("Lakshmi R", "female", 1965), ("Ravi R", "male", 1990),
        ]),
        ("15", NOT_VERIFIED, None, [("Anbu S", "male", 1971)]),
        ("16", None, None, []),
        ("18", None, None, []),
        ("21", None, None, []),
    ],
    "demo:s2": [
        ("3", VERIFIED, ("11.749010", "79.772240"), [
            ("Kannan R", "male", 1959), ("Rani K", "female", 1963),
        ]),
        ("4", None, None, []),
        ("7", None, None, []),
        ("9", None, None, []),
    ],
    "demo:s3": [("27", None, None, []), ("29", None, None, []), ("31", None, None, [])],
    "demo:s4": [("2", None, None, []), ("5", None, None, []), ("8", None, None, [])],
}

# People who live on a street but are not linked to a household yet.
UNLINKED = {
    "demo:s1": [("Kavitha P", "female", 1988), ("Senthil P", "male", 1985)],
    "demo:s2": [("Murugan S", "male", 1965)],
}


def import_geography():
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "demo_geography.csv"
        with path.open("w", encoding="utf-8", newline="") as file:
            writer = csv.writer(file)
            writer.writerow(CSV_FIELDS)
            for key, parent, name, kind in GEOGRAPHY:
                writer.writerow([key, parent, name, kind, "", '{"demo": true}'])
        call_command("import_tn_geography", csv=path)
    return {
        key: Organization.objects.get(
            org_type="govt", metadata__care_tn_geography__key=key
        )
        for key, *_ in GEOGRAPHY
    }


def make_roles():
    roles = {}
    for name, slugs in ROLES.items():
        role, _ = RoleModel.objects.get_or_create(
            name=name,
            defaults={
                "description": "Demo role for the MTM survey app",
                "contexts": ["GOVT_ORG"],
            },
        )
        permissions = PermissionModel.objects.filter(slug__in=slugs)
        missing = set(slugs) - set(permissions.values_list("slug", flat=True))
        if missing:
            raise SystemExit(
                f"Missing permissions {sorted(missing)}. Run sync_permissions_roles "
                "with the care_tn plug registered."
            )
        for permission in permissions:
            RolePermission.objects.get_or_create(role=role, permission=permission)
        roles[name] = role
    return roles


def make_users(areas, roles):
    users = {}
    for index, (username, first, last, gender, role, area) in enumerate(USERS):
        user, created = User.objects.get_or_create(
            username=username,
            defaults={
                "first_name": first,
                "last_name": last,
                "gender": gender,
                "email": f"{username}@care.test",
                "phone_number": f"+9190000002{index:02d}",
                "geo_organization": areas[area],
            },
        )
        if created:
            user.set_password(DEMO_PASSWORD)
            user.save()
        OrganizationUser.objects.get_or_create(
            user=user, organization=areas[area], role=roles[role]
        )
        users[username] = user
    return users


def make_patient(name, gender, year, street, address, phone):
    patient = Patient.objects.filter(
        name=name, year_of_birth=year, geo_organization=street
    ).first()
    if patient:
        return patient
    patient = Patient(
        name=name,
        gender=gender,
        year_of_birth=year,
        phone_number=phone,
        address=address,
        geo_organization=street,
    )
    patient.save()
    return patient


def make_households(areas, actor):
    counter = 0
    for street_key, rows in HOUSEHOLDS.items():
        street = areas[street_key]
        place = street.parent.name
        for door, status, point, members in rows:
            address = f"No. {door}, {street.name}, {place}, Cuddalore 607005"
            household = Household.objects.filter(
                organization=street, address=address
            ).first()
            if household is None:
                household = Household(
                    organization=street,
                    address=address,
                    created_by=actor,
                    updated_by=actor,
                )
                if point:
                    household.latitude, household.longitude = point
                household.save()
                if status:
                    tag, _ = HouseholdTag.objects.get_or_create(
                        organization=street,
                        normalized_name=normalize_household_tag(status),
                        defaults={"name": status},
                    )
                    household.tags.set([tag])
            for name, gender, year in members:
                counter += 1
                phone = f"+9190000001{counter:02d}"
                household.patients.add(
                    make_patient(name, gender, year, street, address, phone)
                )
    for street_key, people in UNLINKED.items():
        street = areas[street_key]
        for name, gender, year in people:
            counter += 1
            make_patient(
                name, gender, year, street,
                f"{street.name}, {street.parent.name}", f"+9190000001{counter:02d}",
            )


with transaction.atomic():
    areas = import_geography()
    roles = make_roles()
    users = make_users(areas, roles)
    make_households(areas, users["mtm-whv"])

print("MTM demo data is ready.")
print(f"Sign in as mtm-whv or mtm-viewer with password {DEMO_PASSWORD}")
print(f"Kudikadu Colony area id: {areas['demo:h1'].external_id}")
