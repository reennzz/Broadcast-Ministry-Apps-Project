-- PostgreSQL (Supabase) Schema for BroadcastTeamApp
-- Matches backend/prisma/schema.prisma

-- CreateEnum
CREATE TYPE "Location" AS ENUM ('BARAT', 'UTARA', 'BOTH');

-- CreateEnum
CREATE TYPE "Site" AS ENUM ('BARAT', 'UTARA');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PIC', 'MOVING_CAM', 'RIGHT_CAM', 'WIDE_CAM', 'CENTRE_CAM', 'SWITCHER');

-- CreateTable
CREATE TABLE "Member" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "location" "Location" NOT NULL,
    "canCamper" BOOLEAN NOT NULL DEFAULT false,
    "canSwitcher" BOOLEAN NOT NULL DEFAULT false,
    "isPic" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Service" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "onSchedule" BOOLEAN NOT NULL DEFAULT true,
    "litBarat" BOOLEAN NOT NULL DEFAULT false,
    "litUtara" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Assignment" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "site" "Site" NOT NULL,
    "role" "Role" NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoricalDuty" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,

    CONSTRAINT "HistoricalDuty_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceLink" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "site" "Site" NOT NULL,
    "spotifyUrl" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ServiceLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Gear" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "serialNumber" TEXT NOT NULL DEFAULT '',
    "imagePath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Gear_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Member_nickname_key" ON "Member"("nickname");

-- CreateIndex
CREATE UNIQUE INDEX "Service_date_key" ON "Service"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Assignment_serviceId_site_role_position_key" ON "Assignment"("serviceId", "site", "role", "position");

-- CreateIndex
CREATE UNIQUE INDEX "HistoricalDuty_serviceId_memberId_key" ON "HistoricalDuty"("serviceId", "memberId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceLink_serviceId_site_key" ON "ServiceLink"("serviceId", "site");

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricalDuty" ADD CONSTRAINT "HistoricalDuty_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricalDuty" ADD CONSTRAINT "HistoricalDuty_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceLink" ADD CONSTRAINT "ServiceLink_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable Auth
CREATE TABLE IF NOT EXISTS "Auth" (
    "id" TEXT NOT NULL DEFAULT (gen_random_uuid())::text,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'ADMIN',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Auth_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Auth_role_check" CHECK ("role" IN ('ADMIN', 'PIC Barat', 'PIC Utara'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "Auth_username_key" ON "Auth"("username");

ALTER TABLE "Auth" ENABLE ROW LEVEL SECURITY;
