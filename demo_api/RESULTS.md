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

The initial public checks for health, hotel list, hotel detail, hotel photos and the hotel's room list returned 200. The first POST to /api/v1/auth/token/ returned 401. It stopped before any writes. Authentication remains required. See the local live.csv for the most recent run. No private request bodies, tokens or customer details are included here.
