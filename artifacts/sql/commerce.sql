DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'commerce') THEN
        CREATE SCHEMA commerce;
    END IF;
END $EF$;
CREATE TABLE IF NOT EXISTS commerce.__ef_migrations_history (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL,
    CONSTRAINT "PK___ef_migrations_history" PRIMARY KEY ("MigrationId")
);

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
        IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'commerce') THEN
            CREATE SCHEMA commerce;
        END IF;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE TABLE commerce.listings (
        id uuid NOT NULL,
        reference character varying(200) NOT NULL,
        vehicle_id character varying(200) NOT NULL,
        type character varying(20) NOT NULL,
        status character varying(20) NOT NULL,
        currency character varying(3) NOT NULL,
        legal_approved boolean NOT NULL,
        legal_approved_by character varying(200),
        legal_approved_at timestamptz,
        notes character varying(4000),
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        markets character varying(200) NOT NULL,
        CONSTRAINT "PK_listings" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE TABLE commerce.price_book (
        id uuid NOT NULL,
        vehicle_id character varying(200) NOT NULL,
        variant character varying(200),
        currency character varying(3) NOT NULL,
        base_price numeric(18,2),
        market_price numeric(18,2),
        estimated_landed_price numeric(18,2),
        final_price_usd numeric(18,2),
        is_estimated boolean NOT NULL,
        sellable boolean NOT NULL,
        verified boolean NOT NULL,
        verified_by character varying(200),
        source character varying(2000),
        price_updated_at timestamptz,
        recorded_at timestamptz NOT NULL,
        costs jsonb NOT NULL,
        fx jsonb NOT NULL,
        CONSTRAINT "PK_price_book" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE TABLE commerce.listing_images (
        id uuid NOT NULL,
        file character varying(2048) NOT NULL,
        original_name character varying(512) NOT NULL,
        angle character varying(64) NOT NULL,
        source character varying(200) NOT NULL,
        license character varying(200) NOT NULL,
        verified boolean NOT NULL,
        verified_by character varying(200),
        listing_id uuid,
        CONSTRAINT "PK_listing_images" PRIMARY KEY (id),
        CONSTRAINT "FK_listing_images_listings_listing_id" FOREIGN KEY (listing_id) REFERENCES commerce.listings (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE TABLE commerce.listing_prices (
        id uuid NOT NULL,
        listing_id uuid NOT NULL,
        base_price numeric(18,2),
        market_price numeric(18,2),
        estimated_landed_price numeric(18,2),
        final_price_usd numeric(18,2),
        currency character varying(3) NOT NULL,
        is_estimated boolean NOT NULL,
        sellable boolean NOT NULL,
        verified boolean NOT NULL,
        verified_by character varying(200),
        verified_at timestamptz,
        source character varying(2000),
        price_updated_at timestamptz,
        destination_country character varying(2),
        fx_rate numeric(18,8),
        fx_from character varying(3),
        fx_to character varying(3),
        fx_date date,
        costs jsonb NOT NULL,
        variants jsonb NOT NULL,
        CONSTRAINT "PK_listing_prices" PRIMARY KEY (id),
        CONSTRAINT "FK_listing_prices_listings_listing_id" FOREIGN KEY (listing_id) REFERENCES commerce.listings (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE INDEX ix_listing_images_listing ON commerce.listing_images (listing_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE UNIQUE INDEX ux_listing_prices_listing ON commerce.listing_prices (listing_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE INDEX ix_listings_status ON commerce.listings (status);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE UNIQUE INDEX ux_listings_reference ON commerce.listings (reference);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE UNIQUE INDEX ux_listings_vehicle ON commerce.listings (vehicle_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE INDEX ix_price_book_recorded_at ON commerce.price_book (recorded_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    CREATE INDEX ix_price_book_vehicle ON commerce.price_book (vehicle_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261206065708_InitialCommerce') THEN
    INSERT INTO commerce.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261206065708_InitialCommerce', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE TABLE commerce.purchase_requests (
        id uuid NOT NULL,
        owner_user_id uuid,
        vehicle_id character varying(200) NOT NULL,
        customer_name character varying(120) NOT NULL,
        customer_email character varying(320) NOT NULL,
        customer_phone character varying(32) NOT NULL,
        note character varying(2000) NOT NULL,
        status character varying(20) NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_purchase_requests" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE TABLE commerce.crm_activities (
        id uuid NOT NULL,
        purchase_request_id uuid NOT NULL,
        type character varying(60) NOT NULL,
        actor character varying(200) NOT NULL,
        summary character varying(2000) NOT NULL,
        created_at timestamptz NOT NULL,
        CONSTRAINT "PK_crm_activities" PRIMARY KEY (id),
        CONSTRAINT "FK_crm_activities_purchase_requests_purchase_request_id" FOREIGN KEY (purchase_request_id) REFERENCES commerce.purchase_requests (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE TABLE commerce.quotations (
        id uuid NOT NULL,
        purchase_request_id uuid NOT NULL,
        owner_user_id uuid,
        reference character varying(60) NOT NULL,
        status character varying(20) NOT NULL,
        snapshot_json jsonb NOT NULL,
        content_sha256 character varying(64) NOT NULL,
        created_at timestamptz NOT NULL,
        expires_at timestamptz NOT NULL,
        responded_at timestamptz,
        created_by character varying(200) NOT NULL,
        responded_by character varying(200),
        CONSTRAINT "PK_quotations" PRIMARY KEY (id),
        CONSTRAINT "FK_quotations_purchase_requests_purchase_request_id" FOREIGN KEY (purchase_request_id) REFERENCES commerce.purchase_requests (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE INDEX ix_crm_activities_purchase_request ON commerce.crm_activities (purchase_request_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE INDEX ix_purchase_requests_owner ON commerce.purchase_requests (owner_user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE INDEX ix_purchase_requests_status ON commerce.purchase_requests (status);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE INDEX ix_purchase_requests_vehicle ON commerce.purchase_requests (vehicle_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE INDEX ix_quotations_owner ON commerce.quotations (owner_user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE INDEX ix_quotations_purchase_request ON commerce.quotations (purchase_request_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE INDEX ix_quotations_status ON commerce.quotations (status);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    CREATE UNIQUE INDEX ux_quotations_reference ON commerce.quotations (reference);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261209101839_Phase6Mvp0Sales') THEN
    INSERT INTO commerce.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261209101839_Phase6Mvp0Sales', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD bank_transfer_reference character varying(200);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_bank_name character varying(200);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_confirmed_amount numeric(18,2);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_confirmed_at timestamptz;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_confirmed_by character varying(200);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_confirmed_by_user_id uuid;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_confirmed_currency character varying(3);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_notes character varying(2000);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_paid_at timestamptz;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_proof_asset_id character varying(200);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_proof_url character varying(2048);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.quotations ADD finance_sender_name character varying(200);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.purchase_requests ADD assigned_to character varying(200);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.purchase_requests ADD follow_up_at timestamptz;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    ALTER TABLE commerce.purchase_requests ADD lost_reason character varying(500);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    CREATE UNIQUE INDEX ux_quotations_bank_transfer_reference ON commerce.quotations (bank_transfer_reference) WHERE bank_transfer_reference IS NOT NULL;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261211205337_FinanceConfirmation') THEN
    INSERT INTO commerce.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261211205337_FinanceConfirmation', '10.0.15');
    END IF;
END $EF$;
COMMIT;

