import { db, one } from './db.js'
export function migrate() {
  db.exec('BEGIN IMMEDIATE')
  try {
    if (one('PRAGMA user_version').user_version === 0)
      db.exec(`
 ALTER TABLE users ADD COLUMN former TEXT DEFAULT '';
 ALTER TABLE users ADD COLUMN hometown TEXT DEFAULT '';
 ALTER TABLE users ADD COLUMN city TEXT DEFAULT '';
 ALTER TABLE users ADD COLUMN bio TEXT DEFAULT '';
 ALTER TABLE users ADD COLUMN today TEXT DEFAULT '';
 ALTER TABLE users ADD COLUMN privacy TEXT DEFAULT 'members';
 ALTER TABLE users ADD COLUMN active INTEGER DEFAULT 1;
 ALTER TABLE users ADD COLUMN seen INTEGER DEFAULT 0;
 ALTER TABLE users ADD COLUMN admin INTEGER DEFAULT 0;
 ALTER TABLE users ADD COLUMN avatar INTEGER;
 ALTER TABLE users ADD COLUMN childhood INTEGER;
 CREATE TABLE resets(uid INTEGER PRIMARY KEY, digest TEXT UNIQUE,expires INTEGER);
 CREATE TABLE relations(uid INTEGER,other INTEGER,status TEXT,PRIMARY KEY(uid,other));
 CREATE INDEX reverse_rel ON relations(other,uid);
 ALTER TABLE schools ADD COLUMN rspo TEXT;
 ALTER TABLE schools ADD COLUMN kind TEXT DEFAULT '';
 ALTER TABLE schools ADD COLUMN aliases TEXT DEFAULT '';
 ALTER TABLE schools ADD COLUMN region TEXT DEFAULT '';
 ALTER TABLE schools ADD COLUMN closed INTEGER DEFAULT 0;
 ALTER TABLE schools ADD COLUMN owner INTEGER;
 CREATE UNIQUE INDEX registry ON schools(rspo);
 CREATE TABLE alumni(school INTEGER,uid INTEGER,role TEXT,PRIMARY KEY(school,uid));
 ALTER TABLE classes ADD COLUMN owner INTEGER;
 ALTER TABLE classes ADD COLUMN mode TEXT DEFAULT 'open';
 ALTER TABLE members ADD COLUMN role TEXT DEFAULT 'Uczeń';
 UPDATE classes SET owner=(SELECT uid FROM members WHERE cid=classes.id ORDER BY rowid LIMIT 1);
 CREATE TABLE requests(cid INTEGER,uid INTEGER,role TEXT,PRIMARY KEY(cid,uid));
 CREATE TABLE invitations(code TEXT PRIMARY KEY,cid INTEGER,creator INTEGER,expires INTEGER);
 CREATE TABLE staff(id INTEGER PRIMARY KEY,name TEXT,account INTEGER);
 INSERT INTO staff SELECT id,name,NULL FROM teachers;
 ALTER TABLE teachers ADD COLUMN staff INTEGER;
 UPDATE teachers SET staff=id;
 ALTER TABLE teachers ADD COLUMN tutor INTEGER DEFAULT 0;
 ALTER TABLE photos ADD COLUMN album INTEGER;
 ALTER TABLE photos ADD COLUMN created INTEGER DEFAULT 0;
 CREATE TABLE albums(id INTEGER PRIMARY KEY AUTOINCREMENT,uid INTEGER,cid INTEGER,school INTEGER,event INTEGER,name TEXT,privacy TEXT);
 CREATE TABLE tags(id INTEGER PRIMARY KEY,photo INTEGER,uid INTEGER,target INTEGER,x REAL,y REAL,label TEXT,accepted INTEGER);
 CREATE TABLE posts(id INTEGER PRIMARY KEY AUTOINCREMENT,uid INTEGER,scope TEXT,target INTEGER,title TEXT,body TEXT,pinned INTEGER,created INTEGER);
 CREATE INDEX topics ON posts(scope,target,id);
 CREATE TABLE notices(id INTEGER PRIMARY KEY,uid INTEGER,actor INTEGER,body TEXT,path TEXT,created INTEGER,seen INTEGER DEFAULT 0);
 CREATE INDEX inbox ON notices(uid,id);
 ALTER TABLE messages ADD COLUMN attachment BLOB;
 CREATE TABLE receipts(uid INTEGER,room TEXT,last INTEGER,PRIMARY KEY(uid,room));
 CREATE TABLE options(id INTEGER PRIMARY KEY,event INTEGER,place TEXT,date TEXT);
 CREATE TABLE votes(option INTEGER,uid INTEGER,PRIMARY KEY(option,uid));
 CREATE TABLE reports(id INTEGER PRIMARY KEY,uid INTEGER,kind TEXT,target INTEGER,reason TEXT,created INTEGER,reviewer INTEGER,decision TEXT,reviewed INTEGER);
 CREATE INDEX messages_room ON messages(cid,id);
 CREATE INDEX private_messages ON messages(uid,recipient,id);
 CREATE INDEX members_uid ON members(uid,cid);
 CREATE INDEX classes_school ON classes(school);
 CREATE INDEX school_photos ON photos(school);
 CREATE INDEX personal_photos ON photos(uid);
 CREATE INDEX class_photos ON photos(cid);
 PRAGMA user_version=1;`)
    if (one('PRAGMA user_version').user_version === 1)
      db.exec(`
ALTER TABLE schools ADD COLUMN search TEXT;
CREATE TRIGGER index_school AFTER INSERT ON schools BEGIN
UPDATE schools SET search=fold(new.name||' '||new.city||' '||new.address||' '||new.kind||' '||new.region||' '||new.aliases||' '||coalesce(new.rspo,'')) WHERE id=new.id;
END;
CREATE TRIGGER refresh_school AFTER UPDATE OF name,city,address,kind,region,aliases,rspo ON schools BEGIN
UPDATE schools SET search=fold(new.name||' '||new.city||' '||new.address||' '||new.kind||' '||new.region||' '||new.aliases||' '||coalesce(new.rspo,'')) WHERE id=new.id;
END;
UPDATE schools SET name=name;
PRAGMA user_version=2;`)
    if (one('PRAGMA user_version').user_version === 2)
      db.exec(`
 ALTER TABLE posts ADD COLUMN year INTEGER;
 INSERT INTO albums(uid,cid,event,name,privacy) SELECT uid,cid,id,title,'group' FROM events WHERE id NOT IN(SELECT event FROM albums WHERE event IS NOT NULL);
 PRAGMA user_version=3;`)
    if (one('PRAGMA user_version').user_version === 3)
      db.exec(`
 CREATE TRIGGER report_photo AFTER DELETE ON photos BEGIN UPDATE reports SET decision='deleted',reviewed=unixepoch()*1000 WHERE kind='photo' AND target=old.id AND decision IS NULL; END;
 CREATE TRIGGER report_message AFTER DELETE ON messages BEGIN UPDATE reports SET decision='deleted',reviewed=unixepoch()*1000 WHERE kind='message' AND target=old.id AND decision IS NULL; END;
 CREATE TRIGGER report_post AFTER DELETE ON posts BEGIN UPDATE reports SET decision='deleted',reviewed=unixepoch()*1000 WHERE kind='post' AND target=old.id AND decision IS NULL; END;
 PRAGMA user_version=4;`)
    if (one('PRAGMA user_version').user_version === 4)
      db.exec(`
 CREATE TABLE verification(email TEXT PRIMARY KEY,digest TEXT,expires INTEGER,attempts INTEGER);
 CREATE INDEX seen_events ON attending(uid,event);
 CREATE INDEX notices_by_actor ON notices(actor);
 CREATE INDEX users_by_school ON alumni(school,uid);
 PRAGMA user_version=5;`)
    if (one('PRAGMA user_version').user_version === 5)
      db.exec(`
 CREATE TABLE counters(kind TEXT PRIMARY KEY, last INTEGER);
 INSERT INTO counters SELECT 'photos',coalesce(max(id),0) FROM photos;
 INSERT INTO counters SELECT 'messages',coalesce(max(id),0) FROM messages;
 INSERT INTO counters SELECT 'classes',coalesce(max(id),0) FROM classes;
 PRAGMA user_version=6;`)
    if (one('PRAGMA user_version').user_version === 6)
      db.exec(`
 ALTER TABLE users ADD COLUMN nickname TEXT NOT NULL DEFAULT '';
 ALTER TABLE users ADD COLUMN searchable INTEGER NOT NULL DEFAULT 1 CHECK(searchable IN (0,1));
 CREATE TABLE topic_watches(uid INTEGER, topic INTEGER, watching INTEGER NOT NULL, PRIMARY KEY(uid,topic));
 CREATE INDEX topic_watchers ON topic_watches(topic);
 CREATE TRIGGER forget_topic AFTER DELETE ON posts BEGIN DELETE FROM topic_watches WHERE topic=OLD.id; END;
 PRAGMA user_version=7;`)
    if (one('PRAGMA user_version').user_version === 7)
      db.exec(`
 CREATE TABLE groups(id INTEGER PRIMARY KEY AUTOINCREMENT,school INTEGER REFERENCES schools,name TEXT,description TEXT,start INTEGER,end INTEGER,owner INTEGER REFERENCES users);
 CREATE TABLE group_members(gid INTEGER REFERENCES groups ON DELETE CASCADE,uid INTEGER REFERENCES users,PRIMARY KEY(gid,uid));
 CREATE TABLE group_requests(gid INTEGER REFERENCES groups ON DELETE CASCADE,uid INTEGER REFERENCES users,PRIMARY KEY(gid,uid));
 CREATE INDEX groups_school ON groups(school);
 CREATE INDEX group_members_uid ON group_members(uid,gid);
 CREATE INDEX group_requests_uid ON group_requests(uid,gid);
 PRAGMA user_version=8;`)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
