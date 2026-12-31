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

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE TABLE commerce.order_number_counters (
        year integer NOT NULL,
        next_value integer NOT NULL,
        CONSTRAINT "PK_order_number_counters" PRIMARY KEY (year)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE TABLE commerce.orders (
        id uuid NOT NULL,
        order_number character varying(20) NOT NULL,
        quotation_id uuid NOT NULL,
        purchase_request_id uuid NOT NULL,
        owner_user_id uuid,
        vehicle_id character varying(200) NOT NULL,
        brand_name character varying(200) NOT NULL,
        model_name character varying(200) NOT NULL,
        model_year integer NOT NULL,
        trim_name character varying(200) NOT NULL,
        customer_name character varying(120) NOT NULL,
        customer_email character varying(320) NOT NULL,
        customer_phone character varying(32) NOT NULL,
        currency character varying(3) NOT NULL,
        total_amount numeric(18,2) NOT NULL,
        quotation_reference character varying(60) NOT NULL,
        bank_transfer_reference character varying(200),
        status character varying(20) NOT NULL,
        saga_step character varying(60) NOT NULL,
        vehicle_reserved_at timestamptz,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_orders" PRIMARY KEY (id),
        CONSTRAINT "FK_orders_purchase_requests_purchase_request_id" FOREIGN KEY (purchase_request_id) REFERENCES commerce.purchase_requests (id) ON DELETE RESTRICT,
        CONSTRAINT "FK_orders_quotations_quotation_id" FOREIGN KEY (quotation_id) REFERENCES commerce.quotations (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE TABLE commerce.order_deliveries (
        id uuid NOT NULL,
        order_id uuid NOT NULL,
        city character varying(120),
        address character varying(500),
        scheduled_at timestamptz,
        notes character varying(1000),
        updated_by character varying(200),
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_order_deliveries" PRIMARY KEY (id),
        CONSTRAINT "FK_order_deliveries_orders_order_id" FOREIGN KEY (order_id) REFERENCES commerce.orders (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE TABLE commerce.order_status_history (
        id uuid NOT NULL,
        order_id uuid NOT NULL,
        kind character varying(60) NOT NULL,
        from_status character varying(20),
        to_status character varying(20),
        actor character varying(200) NOT NULL,
        note character varying(2000),
        created_at timestamptz NOT NULL,
        CONSTRAINT "PK_order_status_history" PRIMARY KEY (id),
        CONSTRAINT "FK_order_status_history_orders_order_id" FOREIGN KEY (order_id) REFERENCES commerce.orders (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE UNIQUE INDEX ux_order_deliveries_order ON commerce.order_deliveries (order_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE INDEX ix_order_status_history_order_created ON commerce.order_status_history (order_id, created_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE INDEX ix_orders_owner ON commerce.orders (owner_user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE INDEX "IX_orders_purchase_request_id" ON commerce.orders (purchase_request_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE INDEX ix_orders_status ON commerce.orders (status);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE INDEX ix_orders_vehicle ON commerce.orders (vehicle_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE UNIQUE INDEX ux_orders_number ON commerce.orders (order_number);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    CREATE UNIQUE INDEX ux_orders_quotation ON commerce.orders (quotation_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261212122120_PhaseBOrders') THEN
    INSERT INTO commerce.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261212122120_PhaseBOrders', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261228190156_AddListingPriceChanges') THEN
    CREATE TABLE commerce.listing_price_changes (
        id uuid NOT NULL,
        listing_id uuid NOT NULL,
        revision integer NOT NULL,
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
        variant character varying(200),
        requested_by character varying(200) NOT NULL,
        requested_by_user_id uuid,
        requested_at timestamptz NOT NULL,
        CONSTRAINT "PK_listing_price_changes" PRIMARY KEY (id),
        CONSTRAINT "FK_listing_price_changes_listings_listing_id" FOREIGN KEY (listing_id) REFERENCES commerce.listings (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261228190156_AddListingPriceChanges') THEN
    CREATE UNIQUE INDEX ux_listing_price_changes_listing ON commerce.listing_price_changes (listing_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261228190156_AddListingPriceChanges') THEN
    INSERT INTO commerce.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261228190156_AddListingPriceChanges', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229094022_AddSellerSubmissions') THEN
    CREATE TABLE commerce.seller_submission_photo_uploads (
        id uuid NOT NULL,
        owner_user_id uuid NOT NULL,
        file character varying(512) NOT NULL,
        original_name character varying(260) NOT NULL,
        content_type character varying(64) NOT NULL,
        size_bytes bigint NOT NULL,
        width integer NOT NULL,
        height integer NOT NULL,
        created_at timestamptz NOT NULL,
        claimed_at timestamptz,
        submission_id uuid,
        CONSTRAINT "PK_seller_submission_photo_uploads" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229094022_AddSellerSubmissions') THEN
    CREATE TABLE commerce.seller_submissions (
        id uuid NOT NULL,
        reference character varying(80) NOT NULL,
        owner_user_id uuid NOT NULL,
        status character varying(24) NOT NULL,
        make character varying(80) NOT NULL,
        model character varying(80) NOT NULL,
        trim character varying(80),
        year integer NOT NULL,
        mileage_km integer,
        vin character varying(17),
        color character varying(40),
        body_type character varying(30),
        transmission character varying(30),
        fuel_type character varying(30),
        location character varying(120),
        description character varying(2000),
        asking_price numeric(18,2),
        currency character varying(3) NOT NULL,
        submitted_at timestamptz NOT NULL,
        reviewed_at timestamptz,
        reviewed_by character varying(200),
        review_reason character varying(500),
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        revision integer NOT NULL,
        CONSTRAINT "PK_seller_submissions" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229094022_AddSellerSubmissions') THEN
    CREATE TABLE commerce.seller_submission_photos (
        id uuid NOT NULL,
        submission_id uuid NOT NULL,
        file character varying(512) NOT NULL,
        original_name character varying(260) NOT NULL,
        content_type character varying(64) NOT NULL,
        size_bytes bigint NOT NULL,
        width integer NOT NULL,
        height integer NOT NULL,
        slot character varying(32) NOT NULL,
        sort_order integer NOT NULL,
        CONSTRAINT "PK_seller_submission_photos" PRIMARY KEY (id),
        CONSTRAINT "FK_seller_submission_photos_seller_submissions_submission_id" FOREIGN KEY (submission_id) REFERENCES commerce.seller_submissions (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229094022_AddSellerSubmissions') THEN
    CREATE INDEX ix_seller_photo_uploads_cleanup ON commerce.seller_submission_photo_uploads (claimed_at, created_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229094022_AddSellerSubmissions') THEN
    CREATE INDEX ix_seller_photo_uploads_owner ON commerce.seller_submission_photo_uploads (owner_user_id, claimed_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229094022_AddSellerSubmissions') THEN
    CREATE INDEX ix_seller_submission_photos_submission ON commerce.seller_submission_photos (submission_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229094022_AddSellerSubmissions') THEN
    CREATE INDEX ix_seller_submissions_owner ON commerce.seller_submissions (owner_user_id, created_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229094022_AddSellerSubmissions') THEN
    CREATE INDEX ix_seller_submissions_status ON commerce.seller_submissions (status, created_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229094022_AddSellerSubmissions') THEN
    CREATE UNIQUE INDEX ux_seller_submissions_reference ON commerce.seller_submissions (reference);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229094022_AddSellerSubmissions') THEN
    INSERT INTO commerce.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261229094022_AddSellerSubmissions', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229194312_AddSellerNotifications') THEN
    CREATE TABLE commerce.seller_notifications (
        id uuid NOT NULL,
        owner_user_id uuid NOT NULL,
        submission_id uuid NOT NULL,
        reference character varying(80) NOT NULL,
        decision character varying(32) NOT NULL,
        reason character varying(500),
        event_type character varying(60) NOT NULL,
        title character varying(240) NOT NULL,
        body character varying(500) NOT NULL,
        created_at timestamptz NOT NULL,
        is_read boolean NOT NULL,
        read_at timestamptz,
        CONSTRAINT "PK_seller_notifications" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229194312_AddSellerNotifications') THEN
    CREATE INDEX ix_seller_notifications_owner ON commerce.seller_notifications (owner_user_id, created_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229194312_AddSellerNotifications') THEN
    CREATE INDEX ix_seller_notifications_unread ON commerce.seller_notifications (owner_user_id, is_read);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229194312_AddSellerNotifications') THEN
    CREATE UNIQUE INDEX ux_seller_notifications_submission_event ON commerce.seller_notifications (submission_id, event_type);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261229194312_AddSellerNotifications') THEN
    INSERT INTO commerce.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261229194312_AddSellerNotifications', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261230221407_AddMvp1PaymentIntents') THEN
    CREATE TABLE commerce.payment_intents (
        id uuid NOT NULL,
        quotation_id uuid NOT NULL,
        owner_user_id uuid,
        provider character varying(40) NOT NULL,
        provider_payment_id character varying(200) NOT NULL,
        kind character varying(20) NOT NULL,
        amount numeric(18,2) NOT NULL,
        currency character varying(3) NOT NULL,
        status character varying(20) NOT NULL,
        checkout_url character varying(2048) NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        expires_at timestamptz NOT NULL,
        paid_at timestamptz,
        failure_reason character varying(500),
        refunded_at timestamptz,
        refund_reference character varying(200),
        disputed_at timestamptz,
        dispute_note character varying(1000),
        CONSTRAINT "PK_payment_intents" PRIMARY KEY (id),
        CONSTRAINT "FK_payment_intents_quotations_quotation_id" FOREIGN KEY (quotation_id) REFERENCES commerce.quotations (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261230221407_AddMvp1PaymentIntents') THEN
    CREATE TABLE commerce.payment_webhook_receipts (
        id uuid NOT NULL,
        provider character varying(40) NOT NULL,
        provider_event_id character varying(200) NOT NULL,
        event_type character varying(80) NOT NULL,
        payment_intent_id uuid,
        outcome character varying(60) NOT NULL,
        received_at timestamptz NOT NULL,
        processed_at timestamptz NOT NULL,
        CONSTRAINT "PK_payment_webhook_receipts" PRIMARY KEY (id),
        CONSTRAINT "FK_payment_webhook_receipts_payment_intents_payment_intent_id" FOREIGN KEY (payment_intent_id) REFERENCES commerce.payment_intents (id) ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261230221407_AddMvp1PaymentIntents') THEN
    CREATE INDEX ix_payment_intents_owner ON commerce.payment_intents (owner_user_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261230221407_AddMvp1PaymentIntents') THEN
    CREATE INDEX ix_payment_intents_quotation ON commerce.payment_intents (quotation_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261230221407_AddMvp1PaymentIntents') THEN
    CREATE INDEX ix_payment_intents_status ON commerce.payment_intents (status);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261230221407_AddMvp1PaymentIntents') THEN
    CREATE UNIQUE INDEX ux_payment_intents_active ON commerce.payment_intents (quotation_id, kind) WHERE status IN ('Pending', 'Paid', 'Disputed');
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261230221407_AddMvp1PaymentIntents') THEN
    CREATE UNIQUE INDEX ux_payment_intents_provider_payment ON commerce.payment_intents (provider, provider_payment_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261230221407_AddMvp1PaymentIntents') THEN
    CREATE INDEX ix_payment_webhook_receipts_intent ON commerce.payment_webhook_receipts (payment_intent_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261230221407_AddMvp1PaymentIntents') THEN
    CREATE UNIQUE INDEX ux_payment_webhook_receipts_event ON commerce.payment_webhook_receipts (provider, provider_event_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261230221407_AddMvp1PaymentIntents') THEN
    INSERT INTO commerce.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261230221407_AddMvp1PaymentIntents', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM commerce.__ef_migrations_history WHERE "MigrationId" = '20261231005053_AddCommerceConcurrencyTokens') THEN
    INSERT INTO commerce.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261231005053_AddCommerceConcurrencyTokens', '10.0.15');
    END IF;
END $EF$;
COMMIT;
