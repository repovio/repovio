-- CreateEnum
CREATE TYPE "PromptTemplateKind" AS ENUM ('PLAN', 'IMPLEMENT', 'REQUEST_CHANGES');

-- CreateTable
CREATE TABLE "prompt_templates" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "kind" "PromptTemplateKind" NOT NULL,
    "scopeKey" VARCHAR(36) NOT NULL,
    "body" VARCHAR(20000) NOT NULL,
    "repositoryId" UUID,
    "updatedByUserId" UUID,

    CONSTRAINT "prompt_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "prompt_templates_repositoryId_idx" ON "prompt_templates"("repositoryId");

-- CreateIndex
CREATE INDEX "prompt_templates_updatedByUserId_idx" ON "prompt_templates"("updatedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "prompt_templates_kind_scopeKey_key" ON "prompt_templates"("kind", "scopeKey");

-- AddForeignKey
ALTER TABLE "prompt_templates" ADD CONSTRAINT "prompt_templates_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prompt_templates" ADD CONSTRAINT "prompt_templates_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
