export const PrismaErrorCode = {
    VALUE_TOO_LONG: "P2000", // The value exceeds the column's allowed length.
    UNIQUE_CONSTRAINT_VIOLATION: "P2002", // A unique field or combination of fields already exists.
    FOREIGN_KEY_CONSTRAINT_VIOLATION: "P2003", // The operation violates a foreign key constraint.
    CONNECTION_POOL_TIMEOUT: "P2024", // Prisma timed out waiting for a connection from the pool.
    REQUIRED_RECORD_NOT_FOUND: "P2025", // The operation depends on a record that was not found.
    TRANSACTION_CONFLICT: "P2034", // The transaction failed because of a write conflict or deadlock.
} as const;
