export function getTokenIdentifiers() {
    try {
        const token = localStorage.getItem('token');
        if (!token) return [];

        const base64Url = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const base64 = base64Url.padEnd(
            base64Url.length + ((4 - (base64Url.length % 4)) % 4),
            '='
        );
        const payload = JSON.parse(atob(base64));

        return [
            payload.nameid,
            payload.sub,
            payload.email,
            payload.unique_name,
            payload.userId,
            payload.id,
            payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'],
            payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress']
        ]
            .filter(Boolean)
            .map((v) => String(v).toLowerCase());
    } catch {
        return [];
    }
}

export function getCurrentAdmin(users = []) {
    const safeUsers = Array.isArray(users) ? users : [];
    const tokenIds = getTokenIdentifiers();
    if (tokenIds.length === 0) return null;

    return (
        safeUsers.find((u) => {
            const userValues = [u.id, u.email, u.userMail]
                .filter(Boolean)
                .map((v) => String(v).toLowerCase());
            return userValues.some((v) => tokenIds.includes(v));
        }) || null
    );
}

export function getAdminDepartments(departments = [], users = []) {
    const safeDepts = Array.isArray(departments) ? departments : [];
    const tokenIds = getTokenIdentifiers();
    if (tokenIds.length === 0) return [];

    const currentAdmin = getCurrentAdmin(users);

    return safeDepts
        .filter((d) => {
            if (currentAdmin && d.adminId === currentAdmin.id) return true;
            if (d.adminId && tokenIds.includes(String(d.adminId).toLowerCase())) return true;
            if (d.admin?.email && tokenIds.includes(d.admin.email.toLowerCase())) return true;
            return false;
        })
        .sort((a, b) => a.major - b.major);
}

export function getDeskDepartmentId(desk) {
    return desk?.departmentId ?? desk?.department?.id ?? null;
}
