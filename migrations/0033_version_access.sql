-- Access belongs to a version, Open or By Request (issue #248, parent #249;
-- replaces ADR-0018).
--
-- 'open': any User may Add the version straight away. 'request': a User
-- has to Request it first (#215). Like the notes (`0032`), the Draft's
-- Access is `paths."draftAccess"` and Save as New Version copies it into
-- the version (`path_versions."access"`), which never changes afterwards.
-- A new Path's Draft starts Open; after a save, Discard Changes puts back
-- the latest version's.
--
-- There's no closed Path any more: a Path is available from its first
-- published version until its Guide unpublishes them all. Every existing
-- version takes its Path's current Access ('everyone' becomes 'open'), as
-- does an Added copy of it, and so does each Draft. A Path closed today
-- has its published versions unpublished, so it stays unavailable. Closing
-- it already Denied its pending Requests. Dream Sequence is open, so it
-- keeps its version.
--
-- `paths."open"` and `paths."access"` stay, unread by the Worker from now
-- on: a branch preview shares the staging database with main's running
-- code (docs/deployment.md), and rebuilding `paths` to drop them would
-- cascade. A later migration may drop them.
--
-- `paths_draft_updated` (`0032`) is replaced with one that also watches
-- `draftAccess`, since changing it changes the Draft. `BEGIN` and `END`
-- stay in capitals (see `0022`).
--
-- Not re-runnable (adds columns).

alter table "path_versions" add column "access" text not null default 'open' check ("access" in ('open', 'request'));
alter table "paths" add column "draftAccess" text not null default 'open' check ("draftAccess" in ('open', 'request'));

update "path_versions" set "access" = 'request' where "pathId" in (select "id" from "paths" where "access" = 'request');
update "path_versions" set "access" = 'request' where "copiedFrom" in (select "id" from "path_versions" where "access" = 'request');
update "paths" set "draftAccess" = 'request' where "access" = 'request';

update "path_versions" set "published" = 0 where "pathId" in (select "id" from "paths" where "open" = 0 and "addedFrom" is null);

drop trigger "paths_draft_updated";

create trigger "paths_draft_updated" after update of "name", "description", "accessNotes", "draftAccess" on "paths"
when old."name" is not new."name" or old."description" is not new."description"
  or old."accessNotes" is not new."accessNotes" or old."draftAccess" is not new."draftAccess"
BEGIN
  update "paths" set "updatedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where "id" = new."id";
END;
