CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS publisher_profiles (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS publisher_namespaces (
    namespace TEXT PRIMARY KEY,
    publisher_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    reserved_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS account_audit_events (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS publisher_profiles_publisher_idx ON publisher_profiles ((data ->> 'publisherID'));
CREATE INDEX IF NOT EXISTS idempotency_scope_actor_idx ON idempotency_keys ((data ->> 'scope'), (data ->> 'actorID'), created_at);
CREATE INDEX IF NOT EXISTS account_audit_account_idx ON account_audit_events ((data ->> 'accountID'), created_at);
CREATE INDEX IF NOT EXISTS account_audit_publisher_idx ON account_audit_events ((data ->> 'publisherID'), created_at);
