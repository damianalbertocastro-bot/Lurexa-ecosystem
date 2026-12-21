  const isPlatformStudioAuthor =
    isPlatformSuperAdmin
    || PLATFORM_AUTHOR_ROLES.has(claimRole)
    || (!userInactive && userDocRole !== "super_admin" && PLATFORM_AUTHOR_ROLES.has(userDocRole));