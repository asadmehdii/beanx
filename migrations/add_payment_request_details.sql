-- Add JSONB details for payment requests (videos snapshot, ratios, flags)
ALTER TABLE payment_requests
  ADD COLUMN IF NOT EXISTS request_details JSONB;

-- Optional index on status and created_at for admin listing
CREATE INDEX IF NOT EXISTS payment_requests_created_at_idx ON payment_requests(created_at); 