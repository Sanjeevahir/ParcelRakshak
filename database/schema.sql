-- ParcelRakshak initial database schema
-- Run this file inside the parcelrakshak PostgreSQL database.

CREATE TABLE IF NOT EXISTS complaints (
    id BIGSERIAL PRIMARY KEY,
    reference_id VARCHAR(40) NOT NULL UNIQUE,
    service_type VARCHAR(30) NOT NULL
        CHECK (service_type IN ('ecommerce', 'courier', 'india_post')),
    company_name VARCHAR(100) NOT NULL,
    issue_type VARCHAR(150) NOT NULL,
    order_reference VARCHAR(100),
    description TEXT NOT NULL,
    contact VARCHAR(150) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Registered'
        CHECK (status IN ('Registered', 'Under Review', 'Company Contacted', 'Resolved', 'Closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_created_at
    ON complaints (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_complaints_reference_id
    ON complaints (reference_id);

CREATE INDEX IF NOT EXISTS idx_complaints_service_type
    ON complaints (service_type);
