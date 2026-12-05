-- Creates the isolated database used by integration tests.
-- Runs only on a fresh volume (docker-entrypoint-initdb.d semantics).
CREATE DATABASE velora_test OWNER velora;
