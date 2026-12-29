DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'content') THEN
        CREATE SCHEMA content;
    END IF;
END $EF$;
CREATE TABLE IF NOT EXISTS content.__ef_migrations_history (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL,
    CONSTRAINT "PK___ef_migrations_history" PRIMARY KEY ("MigrationId")
);

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
        IF NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname = 'content') THEN
            CREATE SCHEMA content;
        END IF;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE TABLE content.articles (
        id uuid NOT NULL,
        status character varying(20) NOT NULL DEFAULT 'Draft',
        version integer NOT NULL DEFAULT 1,
        author_id character varying(160),
        updated_by character varying(160) NOT NULL,
        scheduled_publish_at timestamptz,
        published_at timestamptz,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        CONSTRAINT "PK_articles" PRIMARY KEY (id),
        CONSTRAINT ck_articles_version_positive CHECK (version > 0)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE TABLE content.article_publications (
        id uuid NOT NULL,
        article_id uuid NOT NULL,
        locale character varying(8) NOT NULL,
        version integer NOT NULL,
        published_at timestamptz NOT NULL,
        published_by character varying(160) NOT NULL,
        CONSTRAINT "PK_article_publications" PRIMARY KEY (id),
        CONSTRAINT ck_article_publications_version_positive CHECK (version > 0),
        CONSTRAINT "FK_article_publications_articles_article_id" FOREIGN KEY (article_id) REFERENCES content.articles (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE TABLE content.article_revisions (
        id uuid NOT NULL,
        article_id uuid NOT NULL,
        revision_number integer NOT NULL,
        snapshot jsonb NOT NULL DEFAULT '{}',
        change_summary character varying(300) NOT NULL,
        edited_by character varying(160) NOT NULL,
        created_at timestamptz NOT NULL,
        CONSTRAINT "PK_article_revisions" PRIMARY KEY (id),
        CONSTRAINT "FK_article_revisions_articles_article_id" FOREIGN KEY (article_id) REFERENCES content.articles (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE TABLE content.article_translations (
        id uuid NOT NULL,
        article_id uuid NOT NULL,
        locale character varying(8) NOT NULL,
        slug character varying(140) NOT NULL,
        title character varying(200) NOT NULL,
        summary character varying(500),
        blocks jsonb NOT NULL DEFAULT '[]',
        CONSTRAINT "PK_article_translations" PRIMARY KEY (id),
        CONSTRAINT "FK_article_translations_articles_article_id" FOREIGN KEY (article_id) REFERENCES content.articles (id) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE INDEX ix_article_publications_article_locale ON content.article_publications (article_id, locale);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE INDEX ix_article_publications_published_at ON content.article_publications (published_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE UNIQUE INDEX ux_article_revisions_article_revision ON content.article_revisions (article_id, revision_number);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE INDEX ix_article_translations_article_id ON content.article_translations (article_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE UNIQUE INDEX ux_article_translations_locale_slug ON content.article_translations (locale, slug);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE INDEX ix_articles_published_at ON content.articles (published_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    CREATE INDEX ix_articles_status_scheduled_at ON content.articles (status, scheduled_publish_at);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261226150211_InitialContent') THEN
    INSERT INTO content.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261226150211_InitialContent', '10.0.15');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261229065116_AddArticleRejectionMetadata') THEN
    ALTER TABLE content.articles ADD rejected_at timestamptz;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261229065116_AddArticleRejectionMetadata') THEN
    ALTER TABLE content.articles ADD rejected_by character varying(160);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261229065116_AddArticleRejectionMetadata') THEN
    ALTER TABLE content.articles ADD rejection_reason character varying(500);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM content.__ef_migrations_history WHERE "MigrationId" = '20261229065116_AddArticleRejectionMetadata') THEN
    INSERT INTO content.__ef_migrations_history ("MigrationId", "ProductVersion")
    VALUES ('20261229065116_AddArticleRejectionMetadata', '10.0.15');
    END IF;
END $EF$;
COMMIT;
