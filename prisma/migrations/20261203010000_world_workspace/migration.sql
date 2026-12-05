CREATE TABLE "WorldWorkspace" (
    "userId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "state" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WorldWorkspace_pkey" PRIMARY KEY ("userId")
);
CREATE INDEX "WorldWorkspace_userId_idx" ON "WorldWorkspace"("userId");
ALTER TABLE "WorldWorkspace" ADD CONSTRAINT "WorldWorkspace_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
