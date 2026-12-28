# Free demo deployment

This project can use Vercel for the React frontend, Render for the Django and
FastAPI services, and Supabase for PostgreSQL.

Free plans have limits: Render web services sleep when idle, and Supabase free
projects can pause after inactivity. Render's free PostgreSQL expires after
30 days, so this setup uses Supabase for the database instead.

## 1. Create the database

1. Create a Supabase project and open its database connection settings.
2. Use the Supabase **session pooler** connection details for Render if the
   direct database host is not reachable.
3. Keep the database host, database name, username, password, and port private.
   Enter them only in the Render environment-variable form.

## 2. Deploy the APIs on Render

1. Push this repository to GitHub, including `render.yaml`.
2. In Render, create a Blueprint from the repository and choose the free plan
   for both services.
3. Enter the Supabase connection values when prompted for `DB_NAME`, `DB_USER`,
   `DB_PASSWORD`, `DB_HOST`, and `DB_PORT` for both services.
4. After deployment, copy the public URL of `hotel-booking-availability` and
   set `AVAILABILITY_SERVICE_URL` on `hotel-booking-api` to that URL followed by
   `/check-availability`.
5. Create an admin account from the Render Shell for `hotel-booking-api`:
   `python manage.py createsuperuser`.

## 3. Deploy the frontend on Vercel

1. Import the same GitHub repository in Vercel and set the Root Directory to
   `frontend`.
2. Add `REACT_APP_API_BASE_URL` with the public URL of `hotel-booking-api`
   (for example, `https://hotel-booking-api.onrender.com`).
3. Deploy the frontend.
4. Copy its deployed origin (for example, `https://your-app.vercel.app`) and
   add it to `CORS_ALLOWED_ORIGINS` on `hotel-booking-api`. Use comma-separated
   origins if you have more than one. Redeploy the API after changing it.

## Dynamic hotel and room photos

Create a public Supabase Storage bucket named `hotel-media` for public photos only.
Generate S3 credentials in Supabase Storage settings. Keep them private.
Set all five variables together on the Render Django service only.

| Variable | Value |
| --- | --- |
| SUPABASE_PROJECT_REF | Project ID without the URL |
| AWS_STORAGE_BUCKET_NAME | hotel-media |
| AWS_S3_REGION_NAME | Supabase S3 region, e.g. ap-southeast-1 |
| AWS_ACCESS_KEY_ID | Supabase S3 access key ID |
| AWS_SECRET_ACCESS_KEY | Supabase S3 secret access key |

The AWS variable names come from django-storages. No AWS account is needed.
With the project ID set, Django ignores the old Vercel MEDIA_URL.
After redeployment, upload a photo through the admin UI and open its public
URL in a private window. Existing records only contain paths. Restore the
original files under those exact paths in the bucket, or remove broken records
before uploading replacements. Keep local copies before removing any records.

## Optional static images without Supabase Storage

Hotel and room photos are Django `ImageField` uploads, and the frontend obtains
their URLs from the database API. The Render filesystem is temporary, so uploaded
image files must also be committed to the Vercel frontend.

1. Create the new hotels and rooms first; note their database IDs.
2. Upload each photo through the app's image manager so the database has its
   image record and filename.
3. Copy the same file into the frontend at the matching path:
   - Hotel: `frontend/public/media/hotels/<hotel-id>/images/<filename>`
   - Room: `frontend/public/media/rooms/<room-id>/images/<filename>`
4. Set `MEDIA_URL` on Render to the Vercel site's media base URL, such as
   `https://your-app.vercel.app/media/`, then redeploy the API.
5. Commit and push the static files, then redeploy Vercel.

The uploaded copy on Render is only temporary; the copy in the frontend is what
keeps the photo available. Any future image change requires adding the file to
the frontend and redeploying it. The old AWS records are not copied, so new
hotel, room, and image records must be created in the fresh database.

## Keep secrets out of Git

Set database passwords and other secrets only in the hosting dashboards. Do not
commit `.env` files or paste passwords into chat. Keep the AWS services running
until the replacement is tested, then turn off any AWS resources you no longer
need to avoid further charges.
