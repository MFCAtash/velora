DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'inventory') THEN
        CREATE SCHEMA inventory;
    END IF;
END $EF$;
CREATE TABLE IF NOT EXISTS inventory.__ef_migrations_history (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL,
    CONSTRAINT "PK___ef_migrations_history" PRIMARY KEY ("MigrationId")
);

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261206080534_InitialInventory') THEN
        IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'inventory') THEN
            CREATE SCHEMA inventory;
        END IF;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261206080534_InitialInventory') THEN
    CREATE TABLE inventory.reservations (
        id uuid NOT NULL,
        stock_item_id uuid NOT NULL,
        vehicle_id character varying(120) NOT NULL,
        kind character varying(32) NOT NULL,
        status character varying(32) NOT NULL,
        idempotency_key character varying(256) NOT NULL,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_reservations" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261206080534_InitialInventory') THEN
    CREATE TABLE inventory.stock_items (
        id uuid NOT NULL,
        vehicle_id character varying(120) NOT NULL,
        vin_encrypted character varying(512),
        location character varying(160) NOT NULL,
        quantity_available integer NOT NULL,
        status character varying(32) NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_stock_items" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261206080534_InitialInventory') THEN
    CREATE TABLE inventory.stock_movements (
        id uuid NOT NULL,
        stock_item_id uuid NOT NULL,
        type character varying(32) NOT NULL,
        delta integer NOT NULL,
        reason character varying(400) NOT NULL,
        occurred_at timestamptz NOT NULL,
        CONSTRAINT "PK_stock_movements" PRIMARY KEY (id),
        CONSTRAINT "FK_stock_movements_stock_items_stock_item_id" FOREIGN KEY (stock_item_id) REFERENCES inventory.stock_items (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261206080534_InitialInventory') THEN
    CREATE INDEX ix_reservations_expires_at ON inventory.reservations (expires_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261206080534_InitialInventory') THEN
    CREATE UNIQUE INDEX ux_reservations_active_per_stock ON inventory.reservations (stock_item_id) WHERE status IN ('Pending','Confirmed');
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261206080534_InitialInventory') THEN
    CREATE UNIQUE INDEX ux_reservations_idempotency_key ON inventory.reservations (idempotency_key);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261206080534_InitialInventory') THEN
    CREATE INDEX ix_stock_items_vehicle_id ON inventory.stock_items (vehicle_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261206080534_InitialInventory') THEN
    CREATE INDEX ix_stock_movements_stock_item_id ON inventory.stock_movements (stock_item_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261206080534_InitialInventory') THEN
    INSERT INTO inventory.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261206080534_InitialInventory', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261212122034_PhaseBVehicleReservations') THEN
    CREATE TABLE inventory.vehicle_reservations (
        id uuid NOT NULL,
        vehicle_id character varying(120) NOT NULL,
        order_id uuid NOT NULL,
        status character varying(32) NOT NULL,
        idempotency_key character varying(256) NOT NULL,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_vehicle_reservations" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261212122034_PhaseBVehicleReservations') THEN
    CREATE INDEX ix_vehicle_reservations_expires_at ON inventory.vehicle_reservations (expires_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261212122034_PhaseBVehicleReservations') THEN
    CREATE INDEX ix_vehicle_reservations_order_id ON inventory.vehicle_reservations (order_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261212122034_PhaseBVehicleReservations') THEN
    CREATE UNIQUE INDEX ux_vehicle_reservations_active_per_vehicle ON inventory.vehicle_reservations (vehicle_id) WHERE status = 'Active';
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261212122034_PhaseBVehicleReservations') THEN
    CREATE UNIQUE INDEX ux_vehicle_reservations_idempotency_key ON inventory.vehicle_reservations (idempotency_key);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM inventory.__ef_migrations_history WHERE "MigrationId" = '20261212122034_PhaseBVehicleReservations') THEN
    INSERT INTO inventory.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261212122034_PhaseBVehicleReservations', '10.0.15');
    END IF;
END $EF$;
COMMIT;

