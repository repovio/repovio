-- AlterTable
ALTER TABLE "repositories" ADD COLUMN     "agentTasksEnabledAt" TIMESTAMP(3),
ADD COLUMN     "agentTimeLimitMinutes" INTEGER NOT NULL DEFAULT 120;

-- AlterTable
ALTER TABLE "work_items" ADD COLUMN     "approvedBody" TEXT,
ADD COLUMN     "approvedTitle" TEXT,
ADD COLUMN     "branchName" VARCHAR(255);

-- CreateTable
CREATE TABLE "agent_sessions" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "externalId" VARCHAR(128) NOT NULL,
    "agent" "CodingAgent" NOT NULL,
    "lastUsedAt" TIMESTAMP(3) NOT NULL,
    "workItemId" UUID NOT NULL,

    CONSTRAINT "agent_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_item_plans" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "revision" INTEGER NOT NULL,
    "body" VARCHAR(60000) NOT NULL,
    "commitSha" VARCHAR(64) NOT NULL,
    "commentUrl" VARCHAR(2048) NOT NULL,
    "workItemId" UUID NOT NULL,

    CONSTRAINT "work_item_plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "agent_sessions_workItemId_key" ON "agent_sessions"("workItemId");

-- CreateIndex
CREATE UNIQUE INDEX "work_item_plans_workItemId_revision_key" ON "work_item_plans"("workItemId", "revision");

-- AddForeignKey
ALTER TABLE "agent_sessions" ADD CONSTRAINT "agent_sessions_workItemId_fkey" FOREIGN KEY ("workItemId") REFERENCES "work_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_item_plans" ADD CONSTRAINT "work_item_plans_workItemId_fkey" FOREIGN KEY ("workItemId") REFERENCES "work_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
