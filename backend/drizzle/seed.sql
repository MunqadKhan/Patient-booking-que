-- ============================================================================
-- ClinicFlow demo seed data — FICTIONAL DEMO DATA ONLY.
-- All people, clinics, and phone numbers are invented for development and QA.
-- Password for all seeded users: Demo@123456 (hashed with scrypt).
-- Never use this data in production.
-- ============================================================================

-- Subscription plans (price in cents)
INSERT INTO subscription_plans (name, description, price_cents, features) VALUES
  ('Starter', 'Free tier for trial clinics', 0, '{"bookings_per_day": 50, "queues": 2, "staff_seats": 3}'),
  ('Standard', 'For growing clinics', 5000, '{"bookings_per_day": 500, "queues": 10, "staff_seats": 20}'),
  ('Clinic', 'For multi-branch clinics', 15000, '{"bookings_per_day": 5000, "queues": 50, "staff_seats": 100}')
ON CONFLICT (id) DO NOTHING;

-- Platform super admin (fictional)
INSERT INTO users (id, email, password_hash, full_name, role, clinic_id, is_active) VALUES
  ('11111111-1111-1111-1111-111111111111', 'admin@clinicflow.demo', 'scrypt$16384,8,1$51b57f4a9ea69fdd75b766a8de52cab0$0d1e9f8c2bdef7a1ce6f64641285bf4dd5e5c4aad20e61784c553e7785262f6ba139fc659b0274d44421a81c6144e3cc789f4c302c3f78b903501beedce82012', 'Platform Admin', 'SUPER_ADMIN', NULL, true)
ON CONFLICT (email) DO NOTHING;

-- Clinic owners (fictional)
INSERT INTO users (id, email, password_hash, full_name, role, clinic_id, is_active) VALUES
  ('22222222-2222-2222-2222-222222222222', 'owner1@clinicflow.demo', 'scrypt$16384,8,1$51b57f4a9ea69fdd75b766a8de52cab0$0d1e9f8c2bdef7a1ce6f64641285bf4dd5e5c4aad20e61784c553e7785262f6ba139fc659b0274d44421a81c6144e3cc789f4c302c3f78b903501beedce82012', 'Fatima Ali', 'CLINIC_OWNER', '33333333-3333-3333-3333-333333333333', true),
  ('22222222-2222-2222-2222-222222222223', 'owner2@clinicflow.demo', 'scrypt$16384,8,1$51b57f4a9ea69fdd75b766a8de52cab0$0d1e9f8c2bdef7a1ce6f64641285bf4dd5e5c4aad20e61784c553e7785262f6ba139fc659b0274d44421a81c6144e3cc789f4c302c3f78b903501beedce82012', 'Bilal Khan', 'CLINIC_OWNER', '44444444-4444-4444-4444-444444444444', true)
ON CONFLICT (email) DO NOTHING;

-- Receptionists (fictional)
INSERT INTO users (id, email, password_hash, full_name, role, clinic_id, is_active) VALUES
  ('22222222-2222-2222-2222-222222222224', 'reception1@clinicflow.demo', 'scrypt$16384,8,1$51b57f4a9ea69fdd75b766a8de52cab0$0d1e9f8c2bdef7a1ce6f64641285bf4dd5e5c4aad20e61784c553e7785262f6ba139fc659b0274d44421a81c6144e3cc789f4c302c3f78b903501beedce82012', 'Sana Malik', 'RECEPTIONIST', '33333333-3333-3333-3333-333333333333', true),
  ('22222222-2222-2222-2222-222222222225', 'reception2@clinicflow.demo', 'scrypt$16384,8,1$51b57f4a9ea69fdd75b766a8de52cab0$0d1e9f8c2bdef7a1ce6f64641285bf4dd5e5c4aad20e61784c553e7785262f6ba139fc659b0274d44421a81c6144e3cc789f4c302c3f78b903501beedce82012', 'Hira Noor', 'RECEPTIONIST', '44444444-4444-4444-4444-444444444444', true)
ON CONFLICT (email) DO NOTHING;

-- Clinics (fictional demo clinics)
INSERT INTO clinics (id, name, slug, description, address, contact_number, timezone, status, booking_enabled, working_days, opening_time, closing_time, owner_id) VALUES
  ('33333333-3333-3333-3333-333333333333', 'Alpine General Clinic', 'alpine-general-clinic', 'Fictional demo clinic for development and QA.', '12 Demo Street, Lahore', '03000000001', 'Asia/Karachi', 'ACTIVE', true, '[1,2,3,4,5]', '09:00:00', '17:00:00', '22222222-2222-2222-2222-222222222222'),
  ('44444444-4444-4444-4444-444444444444', 'Riverside Family Clinic', 'riverside-family-clinic', 'Fictional demo clinic for development and QA.', '45 River Road, Lahore', '03000000002', 'Asia/Karachi', 'PENDING', true, '[1,2,3,4,5,6]', '10:00:00', '18:00:00', '22222222-2222-2222-2222-222222222223')
ON CONFLICT (slug) DO NOTHING;

-- Clinic memberships
INSERT INTO clinic_memberships (clinic_id, user_id, role, is_active) VALUES
  ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', 'CLINIC_OWNER', true),
  ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222224', 'RECEPTIONIST', true),
  ('44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222223', 'CLINIC_OWNER', true),
  ('44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222225', 'RECEPTIONIST', true)
ON CONFLICT (clinic_id, user_id) DO NOTHING;

-- Doctors (fictional)
INSERT INTO doctors (id, clinic_id, user_id, name, specialization, description, is_active, daily_capacity, avg_consultation_minutes) VALUES
  ('55555555-5555-5555-5555-555555555555', '33333333-3333-3333-3333-333333333333', NULL, 'Dr. Ayesha Raza', 'General Physician', 'Fictional demo doctor.', true, 30, 15),
  ('55555555-5555-5555-5555-555555555556', '33333333-3333-3333-3333-333333333333', NULL, 'Dr. Omar Farooq', 'Pediatrician', 'Fictional demo doctor.', true, 25, 20),
  ('55555555-5555-5555-5555-555555555557', '44444444-4444-4444-4444-444444444444', NULL, 'Dr. Mahnoor Baloch', 'Gynecologist', 'Fictional demo doctor.', true, 20, 25)
ON CONFLICT (id) DO NOTHING;

-- Doctor schedules (Mon-Fri 09:00-17:00, lunch break 13:00-14:00)
INSERT INTO doctor_schedules (doctor_id, clinic_id, weekday, start_time, end_time, break_start, break_end) VALUES
  ('55555555-5555-5555-5555-555555555555', '33333333-3333-3333-3333-333333333333', 1, '09:00:00', '17:00:00', '13:00:00', '14:00:00'),
  ('55555555-5555-5555-5555-555555555555', '33333333-3333-3333-3333-333333333333', 2, '09:00:00', '17:00:00', '13:00:00', '14:00:00'),
  ('55555555-5555-5555-5555-555555555555', '33333333-3333-3333-3333-333333333333', 3, '09:00:00', '17:00:00', '13:00:00', '14:00:00'),
  ('55555555-5555-5555-5555-555555555555', '33333333-3333-3333-3333-333333333333', 4, '09:00:00', '17:00:00', '13:00:00', '14:00:00'),
  ('55555555-5555-5555-5555-555555555555', '33333333-3333-3333-3333-333333333333', 5, '09:00:00', '17:00:00', '13:00:00', '14:00:00'),
  ('55555555-5555-5555-5555-555555555556', '33333333-3333-3333-3333-333333333333', 1, '09:00:00', '17:00:00', '13:00:00', '14:00:00'),
  ('55555555-5555-5555-5555-555555555556', '33333333-3333-3333-3333-333333333333', 2, '09:00:00', '17:00:00', '13:00:00', '14:00:00'),
  ('55555555-5555-5555-5555-555555555556', '33333333-3333-3333-3333-333333333333', 3, '09:00:00', '17:00:00', '13:00:00', '14:00:00'),
  ('55555555-5555-5555-5555-555555555556', '33333333-3333-3333-3333-333333333333', 4, '09:00:00', '17:00:00', '13:00:00', '14:00:00'),
  ('55555555-5555-5555-5555-555555555556', '33333333-3333-3333-3333-333333333333', 5, '09:00:00', '17:00:00', '13:00:00', '14:00:00'),
  ('55555555-5555-5555-5555-555555555557', '44444444-4444-4444-4444-444444444444', 1, '10:00:00', '18:00:00', '14:00:00', '15:00:00'),
  ('55555555-5555-5555-5555-555555555557', '44444444-4444-4444-4444-444444444444', 2, '10:00:00', '18:00:00', '14:00:00', '15:00:00'),
  ('55555555-5555-5555-5555-555555555557', '44444444-4444-4444-4444-444444444444', 3, '10:00:00', '18:00:00', '14:00:00', '15:00:00'),
  ('55555555-5555-5555-5555-555555555557', '44444444-4444-4444-4444-444444444444', 4, '10:00:00', '18:00:00', '14:00:00', '15:00:00'),
  ('55555555-5555-5555-5555-555555555557', '44444444-4444-4444-4444-444444444444', 5, '10:00:00', '18:00:00', '14:00:00', '15:00:00'),
  ('55555555-5555-5555-5555-555555555557', '44444444-4444-4444-4444-444444444444', 6, '10:00:00', '14:00:00', NULL, NULL)
ON CONFLICT (doctor_id, weekday) DO NOTHING;

-- Queues (general + doctor queues)
INSERT INTO queues (id, clinic_id, doctor_id, name, is_active) VALUES
  ('66666666-6666-6666-6666-666666666666', '33333333-3333-3333-3333-333333333333', NULL, 'General Queue', true),
  ('66666666-6666-6666-6666-666666666667', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555555', 'Dr. Ayesha Raza Queue', true),
  ('66666666-6666-6666-6666-666666666668', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555556', 'Dr. Omar Farooq Queue', true),
  ('66666666-6666-6666-6666-666666666669', '44444444-4444-4444-4444-444444444444', NULL, 'General Queue', true),
  ('66666666-6666-6666-6666-66666666666a', '44444444-4444-4444-4444-444444444444', '55555555-5555-5555-5555-555555555557', 'Dr. Mahnoor Baloch Queue', true)
ON CONFLICT (id) DO NOTHING;

-- Clinic subscriptions (trialing, fictional simulated payment reference)
INSERT INTO clinic_subscriptions (clinic_id, plan_id, status, trial_start, trial_end) VALUES
  ('33333333-3333-3333-3333-333333333333', (SELECT id FROM subscription_plans WHERE name = 'Standard'), 'ACTIVE', now() - interval '30 days', now() + interval '335 days'),
  ('44444444-4444-4444-4444-444444444444', (SELECT id FROM subscription_plans WHERE name = 'Starter'), 'TRIALING', now(), now() + interval '14 days')
ON CONFLICT DO NOTHING;
