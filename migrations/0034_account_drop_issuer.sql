-- Better Auth 1.7.30 (issue #278). 1.7.0-1.7.2 required `account.issuer`
-- and a unique index on (issuer, accountId); 1.7.3 went back to the 1.6
-- shape, where an account is matched on (providerId, accountId), and never
-- writes `issuer`. `0001` was generated for 1.7.2, so it carries both.
--
-- Drop the index before the column: dropping the column first would leave
-- the index unique on `accountId` alone. Better Auth's upgrade guide gives
-- these two statements for SQLite. Email-code sign-in writes no `account`
-- rows, so there is no data to move. Not re-runnable.
drop index "account_issuer_accountId_uidx";
alter table "account" drop column "issuer";
