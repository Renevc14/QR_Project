-- Migration: Add document_number field to guests table
-- Date: October 30, 2025
-- Purpose: Add document number (carnet/DNI/ID) validation to prevent duplicate guests by name

-- Add document_number column
ALTER TABLE guests
ADD COLUMN document_number TEXT;

-- Create unique constraint on (event_id, document_number)
-- This ensures each event can't have duplicate document numbers
ALTER TABLE guests
ADD CONSTRAINT unique_event_document_number UNIQUE (event_id, document_number);

-- Create index for faster lookups
CREATE INDEX idx_guests_event_document ON guests(event_id, document_number);

-- Add comment to document the column
COMMENT ON COLUMN guests.document_number IS 'Document number, carnet, DNI, or ID number. Used to uniquely identify guests within an event.';
