function fallbackNameFromEmail(email = '') {
  return email.split('@')[0] || 'Student';
}

export function resolveUserRole({
  requestedRole = 'Student',
  existingRole = 'Student',
  allowlisted = false,
}) {
  if (existingRole === 'Admin') {
    return 'Admin';
  }

  if (requestedRole === 'Admin' && allowlisted) {
    return 'Admin';
  }

  return 'Student';
}

export function buildUserProfilePayload({
  uid,
  email = '',
  name = '',
  existingProfile = {},
  requestedRole = 'Student',
  allowlisted = false,
}) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const resolvedRole = resolveUserRole({
    requestedRole,
    existingRole: existingProfile.role,
    allowlisted,
  });
  const requestedAdminDenied = requestedRole === 'Admin' && resolvedRole !== 'Admin';

  return {
    requestedAdminDenied,
    profile: {
      uid,
      email: normalizedEmail,
      name:
        String(name).trim()
        || String(existingProfile.name || '').trim()
        || fallbackNameFromEmail(normalizedEmail),
      role: resolvedRole,
      status: existingProfile.status || 'Active',
      githubConnected: Boolean(existingProfile.githubConnected),
      githubLogin: existingProfile.githubLogin || '',
      githubInstallationId: existingProfile.githubInstallationId || '',
    },
  };
}
