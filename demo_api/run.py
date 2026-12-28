"""Seed two fictional properties via HTTP. No direct database or frontend access."""
import argparse
import csv
import sys
from datetime import date, timedelta
from getpass import getpass
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent
API = "https://hotel-booking-api-8ehi.onrender.com"
FAST = "https://hotel-booking-availability.onrender.com"
A = "/admin-api/"
H = "/api/v1/hotels/"
B = "/api/v1/bookings/"
AUTH = "/api/v1/auth/"
MARK = "Demo property. "
HOTELS = [
    ("Palm Bay Retreat", "Goa", "Palm Grove Lane, Candolim, Goa", "4.6", "goa",
     "Relax by a palm-lined pool a short walk from the beach.",
     [("Garden King", "garden", 4800, "A shaded terrace opens onto a private tropical garden."),
      ("Ocean Sunset Suite", "ocean", 7800, "Watch the sunset from the balcony or unwind in the separate lounge.")]),
    ("Aravalli Lake Haveli", "Udaipur", "Lake View Lane, Ambrai Ghat, Udaipur", "4.8", "udaipur",
     "A lakeside courtyard hotel with carved arches and rooftop dining.",
     [("Indigo Courtyard King", "courtyard", 5400, "Hand-printed fabrics and a quiet courtyard view."),
      ("Pichola Lake Suite", "lake", 8900, "An arched window seat looks out over Lake Pichola.")])
]


def day(n):
    return (date.today() + timedelta(days=n)).isoformat()


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


class Run:
    def __init__(self, report, api=API, fast=FAST):
        self.api, self.fast = api, fast
        self.http = requests.Session()
        self.http.trust_env = False
        self.token = None
        self.report = report
        self.count = 0
        self.report.write("method,path,status,expected,result\n")
        self.report.flush()

    def call(self, method, path, data=None, *, status=200, staff=False,
             guest=None, image=None, fast=False, raw=False):
        url = (self.fast if fast else self.api) + path
        headers = {}
        if staff:
            headers["Authorization"] = "Bearer " + self.token
        elif guest:
            headers["Authorization"] = "EmailToken " + guest
        args = {"json": data}
        if image:
            file = ROOT / "images" / (image + ".jpg")
            args = {"data": data, "files": {"image": (file.name, file.read_bytes(), "image/jpeg")}}
        code = "network-error"
        try:
            res = self.http.request(method, url, headers=headers, timeout=(15, 120),
                                    allow_redirects=False, **args)
            code = res.status_code
        finally:
            self.count += 1
            csv.writer(self.report).writerow([method, path, code, status, "OK" if code == status else "CHECK"])
            self.report.flush()
            print(method, path, code, flush=True)
        if code == 401 and path == AUTH+"token/":
            raise RuntimeError("Staff login rejected. Use the Django admin username and password.")
        check(code == status, f"Unexpected HTTP status on {path}. Check the report.")
        if raw:
            return res
        return res.json() if res.content else None

    def login(self, username, password):
        # Match the input normalization in frontend/src/pages/AdminLogin.js.
        username, password = username.strip(), password.strip()
        check(username and password, "Both Django staff login fields are required.")
        tokens = self.call("POST", AUTH+"token/", dict(username=username, password=password))
        self.token = self.call("POST", AUTH+"token/refresh/", {"refresh": tokens["refresh"]})["access"]
        self.call("GET", AUTH+"profile/", staff=True)

    def rows(self, path):
        page = 1
        rows = []
        while True:
            suffix = ("&" if "?" in path else "?") + f"page={page}"
            body = self.call("GET", path+suffix, staff=True)
            rows.extend(body["results"])
            if not body["next"]:
                return rows
            page += 1

    def create(self, resource, rows, match, data):
        path = A + resource + "/"
        found = [x for x in rows if all(x[k] == data[k] for k in match)]
        check(len(found) <= 1, "Ambiguous demo name. Inspect existing data.")
        if found:
            obj = found[0]
            check(obj.get("description") == data["description"], "Existing record differs. No overwrite.")
        else:
            obj = self.call("POST", path, data, status=201, staff=True)
            rows.append(obj)
        return self.call("GET", path+str(obj["id"])+"/", staff=True)

    def photo(self, kind, obj, key, label):
        item = kind+"/"+str(obj["id"])+"/images/"
        path = A+item
        existing = self.call("GET", path, staff=True)
        if not existing:
            self.call("POST", path+"upload/", {"alt_text": label, "is_primary": "true"},
                      image=key, staff=True, status=201)
        public = H + (item if kind == "rooms" else item[len("hotels/"):])
        pictures = self.call("GET", public)
        check(any(x["alt_text"] == label for x in pictures), "Check the existing photo.")
        if self.api == API:
            url = next(x["image_url"] for x in pictures if x["alt_text"] == label)
            prefix = "https://ejnutzfahffueagiytpx.supabase.co/storage/v1/object/public/hotel-media/"
            check(url.startswith(prefix), "Unexpected storage host. Verify Supabase configuration.")
            result = self.http.get(url, timeout=45, allow_redirects=False)
            ok = result.status_code == 200 and result.content.startswith(b"\xff\xd8")
            csv.writer(self.report).writerow(["GET", "storage/"+key, result.status_code, 200, "OK" if ok else "CHECK"])
            self.report.flush()
            check(ok, "Uploaded image did not return JPEG data.")

    def inventory(self, room):
        path = A+"inventory/"
        rid = room["id"]
        base = dict(room=rid, total_rooms=room["total_rooms"])
        query = f"{path}?room_id={rid}&date_from={day(0)}&date_to={day(59)}&page_size=100"
        records = self.rows(query)
        present = {x["date"] for x in records}
        if day(0) not in present:
            self.call("POST", path, dict(base, date=day(0), booked_rooms=0), status=201, staff=True)
        start = None
        for i in range(1, 61):
            if i < 60 and day(i) not in present:
                if start is None:
                    start = day(i)
            elif start:
                self.call("POST", path+"bulk/", dict(base, start_date=start, end_date=day(i-1)),
                          status=201, staff=True)
                start = None
        records = self.rows(query)
        check(len({x["date"] for x in records}) == 60, "Missing inventory dates")
        self.call("GET", path+str(records[0]["id"])+"/", staff=True)

    def availability(self, rid, n):
        dates = dict(check_in=day(n), check_out=day(n+1))
        answer = self.call("POST", "/check-availability", dict(room_id=rid, **dates), fast=True)
        check(answer["available"], "Demo stay unavailable")
        return dates

    def public(self):
        self.call("GET", "/health", fast=True)
        hotels = self.call("GET", H)["results"]
        for h in hotels:
            item = H+str(h["id"])+"/"
            self.call("GET", item)
            self.call("GET", item+"images/")
            rooms = self.call("GET", item+"rooms/")["results"]
            dated = self.call("GET", item+f"rooms/?check_in={day(7)}&check_out={day(8)}")
            if h.get("description", "").startswith(MARK):
                check(len(dated["results"]) >= 2, "Expected two rooms for the demo dates")
            for r in rooms:
                room = H+"rooms/"+str(r["id"])+"/"
                self.call("GET", room)
                self.call("GET", room+"images/")
                self.call("POST", "/check-availability",
                          dict(room_id=r["id"], check_in=day(7), check_out=day(8)), fast=True)

    def seed(self):
        hotels, rooms, packages = (self.rows(A+k+"/") for k in ("hotels","rooms","packages"))
        stays = []
        for name, city, address, rating, slug, desc, options in HOTELS:
            h = self.create("hotels", hotels, ["name"], dict(name=name, city=city, address=address,
                            rating=rating, price_min=options[0][2], description=MARK+desc))
            self.photo("hotels", h, slug, name+" pool and terrace")
            for i, (title, key, price, description) in enumerate(options):
                features = ["Wi-Fi", "Air conditioning", "Tea and coffee", "Balcony" if i else "Garden view"]
                room = self.create("rooms", rooms, ["room_name","hotel"], dict(
                    hotel=h["id"], room_name=title, room_type="suite" if i else "deluxe",
                    bed_type="king", size_in_sqft=520 if i else 330, price_per_night=price,
                    max_adults=2, max_children=1, max_guests=3, total_rooms=5, available_rooms=5,
                    amenities=features, is_refundable=True, free_cancellation=True,
                    description=description, is_available=True))
                self.photo("rooms", room, key, title+" at "+name)
                self.inventory(room)
                for meal in (False, True):
                    offer = self.create("packages", packages, ["name","room"], dict(
                        hotel=h["id"], room=room["id"], name=title+(" with breakfast" if meal else " room only"),
                        price=price+(650 if meal else 0), discount_percentage=0, duration_nights=1,
                        includes_meals=meal, includes_activities=False, is_active=True,
                        amenities=features+(["Breakfast for two"] if meal else []),
                        description="Breakfast for two included." if meal else "One night without meals."))
                if i == 0:
                    stays.append((room["id"], offer["id"], slug))
        self.public()
        existing = self.call("GET", B+"admin/", staff=True)
        for i,(rid,pid,slug) in enumerate(stays):
            uid = "demo-"+slug+"@example.invalid"
            dates = self.availability(rid, 7+i)
            if not any(x["room"] == rid and x["user_email"] == uid for x in existing):
                self.call("POST", B, dict(room=rid, package=pid, user_name="Demo Guest "+str(i+1),
                          user_email=uid, num_adults=2, num_children=0, **dates), status=201)
        saved = self.call("GET", B+"admin/", staff=True)
        for rid,_,slug in stays:
            check(sum(x["room"] == rid and x["user_email"] == "demo-"+slug+"@example.invalid"
                      for x in saved) == 1, "Check booking count")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", action="store_true", help="Create demo data on Render using staff login")
    args = parser.parse_args()
    path = ROOT / ("live.csv" if args.seed else "public.csv")
    if path.exists():
        path.replace(path.with_suffix(".previous.csv"))
    with path.open("w", newline="", encoding="utf-8") as report:
        run = Run(report)
        if args.seed:
            check(sys.stdin.isatty(), "Use an interactive terminal.")
            print("Render demo: 2 hotels, 4 rooms, 8 offers, 6 photos, 60 nights per room, 2 bookings.")
            run.login(input("Django staff username: "), getpass("Django staff password (hidden): "))
            run.seed()
        else:
            run.public()
        print("Completed. Report:", path)


if __name__ == "__main__":
    try:
        main()
    except (requests.RequestException, RuntimeError) as exc:
        sys.exit(str(exc) if isinstance(exc, RuntimeError) else "Network error. Check the CSV before resuming.")
