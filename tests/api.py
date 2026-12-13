"""Check admission, expiration and cleanup on a disposable loopback server only."""
import os
import json
import sqlite3
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPCookieProcessor, Request

url = os.environ.get("FJ_TEST_URL", "http://127.0.0.1:3012/").rstrip("/")
db = Path(os.environ["FJ_TEST_DB"])
assert db.is_file() and urlsplit(url).hostname in ("localhost","127.0.0.1")
class Session:
    def __init__(self):
        self.client = build_opener(HTTPCookieProcessor(CookieJar()))
        with self.client.open(url + "/api.php") as r:
            self.csrf = json.load(r)["csrf"]

    def call(self, action, **body):
        payload=json.dumps(dict(action=action,**body)).encode()
        headers={"Content-Type":"application/json","X-FJ-CSRF":self.csrf,"Origin":url}
        req=Request(url + "/api.php",data=payload,headers=headers)
        try:
            with self.client.open(req,timeout=8) as r:
                return json.load(r)
        except HTTPError as err:
            return json.load(err)

host,left,right=Session(),Session(),Session()
assert host.call("create",name=" ")["error"]=="name"
assert host.call("create",name="Guest",password="short")["error"]=="password"
created=host.call("create",name="A")
code=created["code"]
with ThreadPoolExecutor(2) as pool:
    results=list(pool.map(lambda x:x[0].call("join",code=code,name=x[1]),[(left,"B"),(right,"C")]))
assert sorted(r.get("error","ok") for r in results)==["full","ok"]
me={"member":created["member"],"epoch":1}
assert right.call("sync",**me)["error"]=="closed"
assert len(host.call("sync",**me)["peers"])==1
reconnected=host.call("resume",**me)
assert reconnected["epoch"]==2
assert host.call("sync",**me)["error"]=="replaced"
me["epoch"]=2
with sqlite3.connect(db) as con:
    con.execute("UPDATE rooms SET expires=0 WHERE id=(SELECT room_id FROM members WHERE id=?)",(me["member"],))
assert host.call("sync",**me)["error"]=="closed"
fresh=host.call("create",name="A")
with sqlite3.connect(db) as con:
    assert not con.execute("SELECT id FROM members WHERE id=?",(me["member"],)).fetchone()
host.call("leave",member=fresh["member"],epoch=1)
print("Input validation, concurrent admission, session boundaries, resumption, expiry and cleanup OK")

assert host.call("create",name="...")["error"]=="name"
assert host.call("create",name="‌")["error"]=="name"
assert host.call("create",name="Room",capacity=5)["error"]=="pro"
assert host.call("create",name="Room",capacity=7)["error"]=="invalid"
info=host.call("create",name="Host",capacity=4,protocol=2)
control=dict(member=info["member"],epoch=1)
link=info["code"]
assert left.call("join",name="Left",code=link)["error"]=="upgrade"
def enter(user,name,code=link):
    return user.call("join",name=name,code=code,protocol=2)
guest=enter(left,"Left")
third=enter(right,"Right")
extra=Session()
assert guest["capacity"]==4 and third["capacity"]==4
assert left.call("moderate",member=guest["member"],epoch=1,operation="lock",revision=1)["error"]=="host"
def change(op,rev,**data):
    return host.call("moderate",operation=op,revision=rev,**control,**data)
assert change("lock",1)["locked"]==1
assert enter(extra,"Extra")["error"]=="locked"
assert change("unlock",1)["error"]=="changed"
assert change("unlock",2)["locked"]==0
rotated=change("rotate",3)
assert enter(extra,"Extra")["error"]=="invite"
assert enter(extra,"Extra",rotated["code"])["member"]
assert len(host.call("sync",**control)["peers"])==3
code=change("remove",4,target=guest["member"])["code"]
assert left.call("sync",member=guest["member"],epoch=1)["error"]=="removed"
assert enter(left,"Left",code)["error"]=="removed"
assert enter(Session(),"New",rotated["code"])["error"]=="invite"
assert len(host.call("sync",**control)["peers"])==2
assert enter(Session(),"New",code)["capacity"]==4
assert host.call("leave",**control)["left"]
print("Four seats, owner controls, stale revisions, invite rotation, removal and readmission rules OK")
