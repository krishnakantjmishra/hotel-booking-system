# API checks · 29 December 2026

## Isolated Django and FastAPI

247 HTTP responses matched expectations. There were 201 responses with HTTP 200, 34 with HTTP 201 (created) and 12 with HTTP 204 (deleted, no response body). The 56 Postman entries match the tested methods, normalized paths and status codes. The Python runner made these calls, not the Postman client.

| Method | Path | HTTP | Count |
| --- | --- | ---: | ---: |
| POST | /admin-api/hotels/ | 201 | 2 |
| POST | /admin-api/hotels/:id/images/upload/ | 201 | 2 |
| POST | /admin-api/rooms/ | 201 | 4 |
| POST | /admin-api/rooms/:id/images/upload/ | 201 | 4 |
| POST | /admin-api/inventory/ | 201 | 4 |
| POST | /admin-api/inventory/bulk/ | 201 | 4 |
| POST | /admin-api/packages/ | 201 | 8 |
| POST | /api/v1/bookings/ | 201 | 2 |
| DELETE | /admin-api/hotels/:id/images/:id/ | 204 | 2 |
| DELETE | /admin-api/rooms/:id/images/:id/ | 204 | 2 |
| POST | /api/v1/hotels/ | 201 | 2 |
| POST | /api/v1/hotels/:id/rooms/ | 201 | 2 |
| DELETE | /admin-api/inventory/:id/ | 204 | 2 |
| DELETE | /admin-api/packages/:id/ | 204 | 2 |
| DELETE | /admin-api/rooms/:id/ | 204 | 2 |
| DELETE | /admin-api/hotels/:id/ | 204 | 2 |

An earlier local booking POST returned 503 because the harness configured the Django module after startup instead of the active settings object. The corrected harness points to its own loopback FastAPI port. Both booking requests then returned 201. No production service URL was changed.

The first local package list split eight offers across two pages. The admin API now uses its existing larger pagination class, joins the related room and breaks ordering ties by ID. A regression check verifies eight offers on the default page and all eight across pages of three. Clients should still follow pagination beyond the default limit.

## Live deployment

The first staff login returned 401 and stopped before writes. The subsequent authenticated run completed with 110 successful checks, including six JPEG downloads. There were 80 HTTP 200 responses and 30 HTTP 201 responses. No failures were recorded in the completed run.

| Live POST path | HTTP | Count |
| --- | ---: | ---: |
| /admin-api/hotels/ | 201 | 2 |
| /admin-api/hotels/:id/images/upload/ | 201 | 2 |
| /admin-api/rooms/ | 201 | 4 |
| /admin-api/rooms/:id/images/upload/ | 201 | 4 |
| /admin-api/inventory/ | 201 | 4 |
| /admin-api/inventory/bulk/ | 201 | 4 |
| /admin-api/packages/ | 201 | 8 |
| /api/v1/bookings/ | 201 | 2 |

The runner verified 60 inventory dates per room (240 rows from December 29, 2026 through February 26, 2027) and one booking per demo guest. A separate January 5–6 catalogue check showed two rooms per new hotel, two packages per room and one image per hotel and room. The existing Taj hotel returned zero rooms for those dates and was left unchanged. OTP delivery, edits, cancellations and deletes were not tested on production.
