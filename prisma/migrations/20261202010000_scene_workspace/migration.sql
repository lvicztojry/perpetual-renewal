CREATE TABLE "SceneWorkspace" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientRequestId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "state" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SceneWorkspace_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SceneWorkspace_userId_clientRequestId_key" ON "SceneWorkspace"("userId", "clientRequestId");
CREATE INDEX "SceneWorkspace_userId_idx" ON "SceneWorkspace"("userId");
ALTER TABLE "SceneWorkspace" ADD CONSTRAINT "SceneWorkspace_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
