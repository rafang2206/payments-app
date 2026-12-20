-- Runs once, when the volume is created. The e2e tests use their own database
-- so that they never touch the development data.
CREATE DATABASE payments_test OWNER payments;
