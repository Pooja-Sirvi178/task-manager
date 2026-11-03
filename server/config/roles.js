const ROLES = Object.freeze({
    ADMIN: "admin",
    MANAGER: "manager",
    MEMBER: "member",
});

module.exports = {ROLES, ROLE_LIST: Object.values(ROLES)};