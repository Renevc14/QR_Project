-- Seed data para testing

-- Insert sample event
INSERT INTO events (name, description, event_date, location) VALUES
('Tech Conference 2025', 'Annual technology conference', '2025-11-15 09:00:00+00', 'Centro de Convenciones'),
('Workshop AI', 'Taller de inteligencia artificial', '2025-12-01 14:00:00+00', 'Sala Virtual');

-- Get the first event ID for sample guests
DO $$
DECLARE
    event_uuid UUID;
BEGIN
    SELECT id INTO event_uuid FROM events WHERE name = 'Tech Conference 2025' LIMIT 1;

    -- Insert sample guests
    INSERT INTO guests (event_id, name, email, qr_code, checked_in) VALUES
    (event_uuid, 'Juan Pérez', 'juan@example.com', 'QR-' || gen_random_uuid()::text, FALSE),
    (event_uuid, 'María García', 'maria@example.com', 'QR-' || gen_random_uuid()::text, FALSE),
    (event_uuid, 'Carlos López', 'carlos@example.com', 'QR-' || gen_random_uuid()::text, TRUE),
    (event_uuid, 'Ana Martínez', 'ana@example.com', 'QR-' || gen_random_uuid()::text, FALSE),
    (event_uuid, 'Luis Rodríguez', 'luis@example.com', 'QR-' || gen_random_uuid()::text, TRUE);
END $$;
