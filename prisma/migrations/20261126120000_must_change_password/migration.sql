-- #326: a manager signed in with a temporary password must set their own before using the portal
ALTER TABLE "User" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
