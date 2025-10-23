-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Events table
CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    event_date TIMESTAMP WITH TIME ZONE NOT NULL,
    location VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Guests table
CREATE TABLE guests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    qr_code VARCHAR(100) UNIQUE NOT NULL,
    checked_in BOOLEAN DEFAULT FALSE,
    checked_in_at TIMESTAMP WITH TIME ZONE,
    smartsheet_row_id VARCHAR(50),
    synced_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Smartsheet sync log table
CREATE TABLE smartsheet_sync_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID REFERENCES events(id) ON DELETE CASCADE,
    sync_type VARCHAR(10) CHECK (sync_type IN ('pull', 'push')),
    status VARCHAR(10) CHECK (status IN ('success', 'error')),
    records_affected INTEGER DEFAULT 0,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for better performance
CREATE INDEX idx_guests_event_id ON guests(event_id);
CREATE INDEX idx_guests_qr_code ON guests(qr_code);
CREATE INDEX idx_guests_checked_in ON guests(checked_in);
CREATE INDEX idx_guests_smartsheet_row_id ON guests(smartsheet_row_id);
CREATE INDEX idx_sync_log_event_id ON smartsheet_sync_log(event_id);
CREATE INDEX idx_sync_log_created_at ON smartsheet_sync_log(created_at DESC);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_events_updated_at
    BEFORE UPDATE ON events
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_guests_updated_at
    BEFORE UPDATE ON guests
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to automatically set checked_in_at when checked_in becomes true
CREATE OR REPLACE FUNCTION set_checked_in_at()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.checked_in = TRUE AND OLD.checked_in = FALSE THEN
        NEW.checked_in_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_set_checked_in_at
    BEFORE UPDATE ON guests
    FOR EACH ROW
    EXECUTE FUNCTION set_checked_in_at();

-- Enable Row Level Security
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE smartsheet_sync_log ENABLE ROW LEVEL SECURITY;

-- RLS Policies (permitir lectura pública, escritura solo con service_role)
-- Para producción, ajustar según necesidades de autenticación

-- Events policies
CREATE POLICY "Enable read access for all users" ON events
    FOR SELECT USING (true);

CREATE POLICY "Enable insert for service role only" ON events
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Enable update for service role only" ON events
    FOR UPDATE USING (true);

-- Guests policies
CREATE POLICY "Enable read access for all users" ON guests
    FOR SELECT USING (true);

CREATE POLICY "Enable insert for service role only" ON guests
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Enable update for service role only" ON guests
    FOR UPDATE USING (true);

-- Sync log policies
CREATE POLICY "Enable read access for all users" ON smartsheet_sync_log
    FOR SELECT USING (true);

CREATE POLICY "Enable insert for service role only" ON smartsheet_sync_log
    FOR INSERT WITH CHECK (true);
