import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUserProfilePayload, resolveUserRole } from './userProfiles.js';

test('resolveUserRole keeps existing admins as admins', () => {
  assert.equal(
    resolveUserRole({
      requestedRole: 'Student',
      existingRole: 'Admin',
      allowlisted: false,
    }),
    'Admin',
  );
});

test('resolveUserRole only grants admin when the email is allowlisted', () => {
  assert.equal(
    resolveUserRole({
      requestedRole: 'Admin',
      existingRole: 'Student',
      allowlisted: false,
    }),
    'Student',
  );

  assert.equal(
    resolveUserRole({
      requestedRole: 'Admin',
      existingRole: 'Student',
      allowlisted: true,
    }),
    'Admin',
  );
});

test('buildUserProfilePayload preserves non-role profile fields', () => {
  const result = buildUserProfilePayload({
    uid: 'user-123',
    email: 'Founder@Example.com',
    requestedRole: 'Admin',
    allowlisted: false,
    existingProfile: {
      githubConnected: true,
      githubLogin: 'founder',
      githubInstallationId: '42',
      status: 'Active',
    },
  });

  assert.deepEqual(result, {
    requestedAdminDenied: true,
    profile: {
      uid: 'user-123',
      email: 'founder@example.com',
      name: 'founder',
      role: 'Student',
      status: 'Active',
      githubConnected: true,
      githubLogin: 'founder',
      githubInstallationId: '42',
    },
  });
});
