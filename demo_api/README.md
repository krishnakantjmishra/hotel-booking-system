# Hotel Booking API demo

Run commands in PowerShell from the repository root. The scripts use HTTP and skip the frontend. The collection is an optional manual companion.

## Read-only live check

```powershell
.\backend\venv\Scripts\python.exe -B .\demo_api\run.py
```

This checks FastAPI health, the first public catalogue page, hotel and room details, image lists, date search and availability for the rooms returned. The CSV records HTTP outcomes. HTTP 200 on an availability lookup can also mean sold out.

## Add the live demo

```powershell
.\backend\venv\Scripts\python.exe -B .\demo_api\run.py --seed
```

This targets the deployed Render services. Use a working Django staff username and password only at the local prompts. The password is hidden. No browser, database password, storage key or saved bearer token is needed. The runner uses requests from the backend environment.

- Two fictional hotels in Goa and Udaipur, each with two rooms and two one-night offers per room.
- Six original AI-generated JPEGs for those two hotels and four rooms.
- Five units per room for 60 dates starting today. One single-day request plus a bulk range for each room.
- Two one-night demo reservations, seven and eight days ahead, for synthetic guests under the reserved example.invalid domain. These occupy real demo inventory. Email delivery is not being tested.
- No production deletes, cancellations, account edits, or OTP requests. No changes to Taj hotel are intended.

Run one copy at a time. Repeated runs reuse matching demo names, compare descriptions, skip existing photos and dates, and check synthetic guest/room pairs before creating bookings. A later run can extend the 60-day horizon. These checks do not provide database-level idempotency. If interrupted, inspect the last CSV and admin state before retrying. Completed HTTP requests are not rolled back. Do not rename, repurpose or manually edit demo rows between runs.

## Isolated HTTP suite

```powershell
.\backend\venv\Scripts\python.exe -B .\demo_api\isolated.py
```

The interpreter needs packages from both service requirements files, including Uvicorn and SQLAlchemy. The suite uses temporary SQLite, media, a generated staff account, in-memory mail and two loopback servers. It runs the seed twice, then checks profile changes, OTP, guest history, staff and guest cancellations, inventory release, catalogue updates and deletes. It exercises canonical JSON routes, excluding legacy redirect aliases, framework documentation and Django admin HTML. It does not establish PostgreSQL concurrency, external mail delivery or cloud storage durability.

Each script writes an ignored CSV beside it. Use this command to see every non-200 response. Replace isolated with live or public as needed.

```powershell
Import-Csv .\demo_api\isolated.csv | Where-Object status -ne 200 | Format-Table
```

## Postman

Import HotelBooking.postman_collection.json. Select individual requests and review the destination before sending. Use a private environment for username, password, access, refresh, email_token, email and otp. Use local values only. Do not share the populated environment or export responses containing credentials. The tests set temporary run variables. When sending separately, supply the returned values privately for subsequent requests.

Use hotel, room, package, inventory, image and booking for numeric IDs. Set check_in and check_out to future YYYY-MM-DD dates. For an image request choose the corresponding JPEG from images. Set full_name only for a test profile. Writes require allowWrite=yes and deletes (including cancellation) require allowDelete=yes in the environment. Keep both disabled for live browsing. Use disposable local services for destructive requests. Do not run the entire collection on production. The Python runner handles ordering and duplicate checks automatically.
