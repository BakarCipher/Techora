DO $$
BEGIN
  LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM "User") AND NOT EXISTS (
    SELECT 1 FROM "User" u
    JOIN "AuthAccount" a ON a."userId" = u.id
    WHERE u.username = 'administrator' AND u.role = 'SUPER_ADMIN'
      AND u.active AND u.status = 'ACTIVE'
      AND a."providerId" = 'credential' AND length(a.password) > 0
  ) THEN
    RAISE EXCEPTION 'Expected the active administrator with an existing credential. Account cleanup aborted.';
  END IF;

ALTER TABLE "Order" DROP CONSTRAINT "Order_userId_fkey", ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Order" ADD CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Review" DROP CONSTRAINT "Review_userId_fkey", ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE SET NULL ON UPDATE CASCADE;

DELETE FROM "User" WHERE username IS DISTINCT FROM 'administrator';
INSERT INTO "Role" (code, name) VALUES ('ADMIN', 'Admin');
UPDATE "User" SET role = 'ADMIN';
DELETE FROM "Role" WHERE code <> 'ADMIN';
INSERT INTO "RolePermission" ("roleCode", "permissionCode")
SELECT 'ADMIN', code FROM "Permission";

ALTER TABLE "User" ALTER COLUMN role SET DEFAULT 'ADMIN';
ALTER TABLE "User" ADD CONSTRAINT "User_admin_only" CHECK (role = 'ADMIN');
CREATE UNIQUE INDEX "User_role_key" ON "User"(role);

END $$;


