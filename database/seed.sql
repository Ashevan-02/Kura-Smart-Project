-- KuraSmart Seed Data (development only)
-- Test parent password: Test@123456

INSERT INTO parents (id, full_name, email, password_hash, is_verified, preferred_language)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Test Parent',
  'test@example.com',
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.VTtYrKJfTqKjGK',
  true,
  'en'
) ON CONFLICT (email) DO NOTHING;

INSERT INTO children (id, parent_id, given_name, date_of_birth, gender, birth_weight_kg)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'Test Baby',
  '2024-01-01',
  'MALE',
  3.2
) ON CONFLICT DO NOTHING;
