-- CreateEnum
CREATE TYPE "CodingAgent" AS ENUM ('CLAUDE', 'CODEX', 'OPENCODE', 'CUSTOM');

-- AlterTable
ALTER TABLE "repositories" ADD COLUMN     "codingAgent" "CodingAgent" NOT NULL DEFAULT 'OPENCODE';
