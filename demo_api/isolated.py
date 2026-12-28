"""Exercise the HTTP workflow with disposable SQLite, local files and an in-memory mailbox."""
import os
import re
import secrets
import socket
import sys
import tempfile
import time
from threading import Thread
from wsgiref.simple_server import make_server, WSGIRequestHandler

import django
import dotenv
import uvicorn

from run import Run, ROOT, A, B, H, AUTH, check


class Quiet(WSGIRequestHandler):
    def log_message(self, *args):
        pass


def verify(run):
    from django.core import mail
    run.seed()
    bookings = run.call("GET", B+"admin/", staff=True)
    check(len(bookings) == 2, "Booking duplication")
    check(len(run.rows(A+"inventory/?page_size=1000")) == 240, "Inventory count")
    check(len(run.rows(A+"packages/")) == 8, "Offer count")
    first = run.call("GET", A+"packages/", staff=True)
    check(len(first["results"]) == 8 and not first["next"], "Default offer list incomplete")
    check(len(run.rows(A+"packages/?page_size=3")) == 8, "Offer paging")
    run.call("GET", AUTH+"profile/", staff=True)
    run.call("PUT", AUTH+"profile/", {"full_name": "Demo Staff"}, staff=True)
    for i, reservation in enumerate(bookings):
        email = {"email": reservation["user_email"]}
        run.call("POST", B+"otp/request/", email)
        otp = re.search(r"\b\d{6}\b", mail.outbox[-1].body)[0]
        token = run.call("POST", B+"otp/verify/", dict(email, otp=otp))["token"]
        own = run.call("GET", B+"me/", guest=token)
        check(len(own)==1 and own[0]["id"]==reservation["id"], "Booking history")
        route = B+str(reservation["id"])+"/cancel/"
        run.call("DELETE", route, guest=token if i==0 else None, staff=i==1)
        check(run.call("GET", B+"me/", guest=token)[0]["status"]=="cancelled", "Cancellation")
    for item in run.rows(A+"inventory/?page_size=1000"):
        check(item["booked_rooms"]==0, "Capacity not released")
    for kind in ("hotels", "rooms", "packages", "inventory"):
        for item in run.rows(A+kind+"/")[:2]:
            path = A+kind+"/"+str(item["id"])+"/"
            body = run.call("GET",path,staff=True)
            run.call("PUT",path,body,staff=True)
            run.call("PATCH",path,{"total_rooms":5} if kind=="inventory" else {"description":"Updated demo"},staff=True)
            if kind in ("hotels","rooms"):
                for img in body["images"]:
                    run.call("DELETE",path+"images/"+str(img["id"])+"/",staff=True,status=204)
    # Exercise the duplicate catalogue routes and deletes only on disposable rows.
    for i in range(2):
        hotel = run.call("POST",H,dict(name=f"Fixture {i}",city="City",address="Local",rating=4,price_min=100),
                         staff=True,status=201)
        path = H+str(hotel["id"])+"/"
        run.call("PUT",path,hotel,staff=True)
        room = run.call("POST",path+"rooms/",dict(room_name="Fixture",price_per_night=100),staff=True,status=201)
        detail = H+"rooms/"+str(room["id"])+"/"
        run.call("PUT",detail,room,staff=True)
        run.call("DELETE",detail,staff=True)
        run.call("DELETE",path,staff=True)
    for kind in ("inventory","packages","rooms","hotels"):
        for row in run.rows(A+kind+"/")[:2]:
            run.call("DELETE",A+kind+"/"+str(row["id"])+"/",staff=True,status=204)


def test(tmp):
    sys.path.insert(0,str(ROOT.parent/"backend"))
    sys.path.insert(0,str(ROOT.parent/"microservices"/"availability_service"))
    dotenv.load_dotenv = lambda *a, **kw: False
    os.environ.update(DJANGO_SETTINGS_MODULE="core.settings",SECRET_KEY=secrets.token_hex(32),
                      ALLOWED_HOSTS="127.0.0.1",SUPABASE_PROJECT_REF="",DEBUG="False")
    from core import settings
    db = tmp+"/local.sqlite3"
    settings.DATABASES={"default":dict(ENGINE="django.db.backends.sqlite3",NAME=db)}
    settings.MEDIA_ROOT=tmp+"/media"
    settings.MEDIA_URL="/media/"
    settings.STORAGES["default"]={"BACKEND":"django.core.files.storage.FileSystemStorage"}
    settings.EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"
    settings.DEFAULT_FROM_EMAIL="local@example.invalid"
    django.setup()
    from django.core.management import call_command
    from django.contrib.auth import get_user_model
    from django.core.wsgi import get_wsgi_application
    from django.db import connections
    call_command("migrate",verbosity=0)
    secret = secrets.token_urlsafe(32)
    get_user_model().objects.create_superuser("fixture","fixture@example.invalid",secret)
    import types
    config = types.ModuleType("config")
    config.DATABASE_URL="sqlite:///"+db
    sys.modules["config"]=config
    import main, database
    with socket.socket() as sock, make_server("127.0.0.1",0,get_wsgi_application(),handler_class=Quiet) as server:
        sock.bind(("127.0.0.1",0))
        fast="http://127.0.0.1:"+str(sock.getsockname()[1])
        from django.conf import settings as runtime_settings
        runtime_settings.AVAILABILITY_SERVICE_URL=fast+"/check-availability"
        api="http://127.0.0.1:"+str(server.server_port)
        app=uvicorn.Server(uvicorn.Config(main.app,log_level="error"))
        worker=Thread(target=app.run,kwargs={"sockets":[sock]},daemon=True)
        worker.start()
        Thread(target=server.serve_forever,daemon=True).start()
        try:
            for _ in range(100):
                if app.started:
                    break
                time.sleep(.05)
            with (ROOT/"isolated.csv").open("w",newline="",encoding="utf-8") as f:
                run=Run(f,api,fast)
                run.login(" fixture ", f" {secret} ")
                run.seed()
                verify(run)
                print("Verified",run.count,"HTTP responses.")
        finally:
            server.shutdown()
            app.should_exit=True
            worker.join(5)
            database.engine.dispose()
            connections.close_all()


if __name__=="__main__":
    with tempfile.TemporaryDirectory() as tmp:
        test(tmp)
