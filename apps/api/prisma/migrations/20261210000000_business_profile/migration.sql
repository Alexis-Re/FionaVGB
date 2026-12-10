CREATE TABLE "BusinessProfile" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "name" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "province" TEXT,
    "postalCode" TEXT,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessProfile_pkey" PRIMARY KEY ("id")
);

INSERT INTO "BusinessProfile" ("id", "name", "address", "city", "province", "updatedAt")
VALUES (
    'default',
    'Despensa Fiona',
    'Julio Argentino Roca 1146',
    'Villa General Belgrano',
    'Córdoba',
    CURRENT_TIMESTAMP
)
ON CONFLICT ("id") DO NOTHING;
