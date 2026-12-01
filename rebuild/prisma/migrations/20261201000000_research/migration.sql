-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ResearchCategory" AS ENUM ('moon', 'zodiac', 'tarot', 'horary');

-- CreateEnum
CREATE TYPE "ResearchAction" AS ENUM ('save', 'publish');

-- CreateTable
CREATE TABLE "ResearchDraft" (
    "slug" VARCHAR(64) NOT NULL,
    "category" "ResearchCategory" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" VARCHAR(1600) NOT NULL,
    "source" VARCHAR(300) NOT NULL,
    "version" INTEGER NOT NULL,

    CONSTRAINT "ResearchDraft_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "ResearchPublication" (
    "slug" VARCHAR(64) NOT NULL,
    "category" "ResearchCategory" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" VARCHAR(1600) NOT NULL,
    "source" VARCHAR(300) NOT NULL,
    "version" INTEGER NOT NULL,
    "published_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResearchPublication_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "ResearchAudit" (
    "id" SERIAL NOT NULL,
    "slug" VARCHAR(64) NOT NULL,
    "version" INTEGER NOT NULL,
    "action" "ResearchAction" NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResearchAudit_pkey" PRIMARY KEY ("id")
);

