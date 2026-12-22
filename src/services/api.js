// base url for docker backend
export const BASE_URL = 'http://localhost:8080';

function getAuthHeaders() {
    const token = localStorage.getItem('token');
    return {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
}

// desk endpoints

export async function getDesks() {
    try {
        const response = await fetch(`${BASE_URL}/api/desks`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to fetch desks');
        return await response.json();
    } catch (error) {
        console.error("Error fetching desks:", error);
        return [];
    }
}

export async function getDeskById(deskId) {
    try {
        const response = await fetch(`${BASE_URL}/api/desks/${deskId}`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to fetch desk');
        return await response.json();
    } catch (error) {
        console.error("Error fetching desk:", error);
        return null;
    }
}

// user endpoints

export async function getPendingUsers() {
    try {
        const response = await fetch(`${BASE_URL}/users/approval-pending`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to fetch pending users');
        return await response.json();
    } catch (error) {
        console.error("Error fetching pending users:", error);
        return [];
    }
}

export async function getUserById(userId) {
    try {
        const response = await fetch(`${BASE_URL}/users/${userId}`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to fetch user');
        return await response.json();
    } catch (error) {
        console.error("Error fetching user:", error);
        return null;
    }
}

export async function approveUser(id, approvalData)
{
    try
    {
        const response = await fetch(`${BASE_URL}/users/${id}/approve`,
            {
                method: 'PATCH',
                headers: {
                    'Content-Type':'application/json'
                },
                body: JSON.stringify(approvalData)
            }
        )
        if (!response.ok)
        {
            const error = await response.json();
            throw new Error(error.message || error.Message);
        }
        return await response.json();
    }
    catch (error)
    {
        console.error("Error approving user:", error);
        return null;
    }
}

export async function getDepartments() {
    try {
        const response = await fetch(`${BASE_URL}/departments`, {
            headers: getAuthHeaders()
        });

        if (!response.ok) {
            throw new Error('Failed to fetch departments');
        }

        return await response.json();
    } catch (error) {
        console.error('Error fetching departments:', error);
        return [];
    }
}


export async function rejectUser(id) {
    try {
        const response = await fetch(
            `${BASE_URL}/users/${id}/reject`,
            {
                method: 'PATCH',
                headers: getAuthHeaders()
            }
        );

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || error.Message);
        }

        return await response.json();
    }
    catch (error) {
        console.error("Error rejecting user:", error);
        return null;
    }
}
export async function updateDeskMinorMajor(deskId, data) {
    try {
        const response = await fetch(
            `${BASE_URL}/api/desks/${deskId}/minor-major`,
            {
                method: 'PATCH',
                headers: getAuthHeaders(),
                body: JSON.stringify(data)
            }
        );

        if (!response.ok) {
            throw new Error('Failed to update desk');
        }

        return await response.json();
    }
    catch (error) {
        console.error('Error updating desk:', error);
        return null;
    }
}

// fetch all users for admin view
// this is used as admin login was skipped
// but we need to log in as admin
// todo: remove this once admin login is implemented
export async function getAllUsers() {
    try {
        const response = await fetch(`${BASE_URL}/users`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to fetch users');
        return await response.json();
    } catch (error) {
        console.error("Error fetching users:", error);
        return [];
    }
}

// report endpoints

export async function getReports() {
    try {
        const response = await fetch(`${BASE_URL}/api/reports`, { headers: getAuthHeaders() });
        if (!response.ok) throw new Error('Failed to fetch reports');
        return await response.json();
    } catch (error) {
        console.error("Error fetching reports:", error);
        return [];
    }
}

export async function deleteReport(reportId) {
    try {
        const response = await fetch(`${BASE_URL}/api/reports/${reportId}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        if (!response.ok) throw new Error('Failed to delete report');
        return true;
    } catch (error) {
        console.error("Error deleting report:", error);
        return false;
    }
}

export async function assignDesk(deskId, userId) {

    try {
        const response = await fetch(
            `${BASE_URL}/api/desks/${deskId}/assignment`,
            {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify({
                    userId
                })
            }
        );

        if (!response.ok) {
            throw new Error('Failed to assign desk');
        }

        return await response.json();
    }
    catch (error) {
        console.error('Error assigning desk:', error);
        return null;
    }
    
    
}
export async function unassignDesk(
    deskId,
    userId
) {
    try {

        const response = await fetch(
            `${BASE_URL}/api/desks/${deskId}/assignment`,
            {
                method: 'DELETE',
                headers: getAuthHeaders(),
                body: JSON.stringify({
                    userId
                })
            }
        );

        if (!response.ok) {
            throw new Error(
                'Failed to unassign desk'
            );
        }

        return await response.json();
    }
    catch (error) {
        console.error(
            'Error unassigning desk:',
            error
        );

        return null;
    }
}

    // pico cluster endpoints

    export async function createDepartment(major, startTime = '08:00:00', endTime = null) {
        try {
            const response = await fetch(`${BASE_URL}/departments`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify({
                    major: Number(major),
                    startTime,
                    endTime
                })
            });
            const data = await response.json().catch(() => null);
            if (!response.ok) {
                return { ok: false, message: data?.message || 'Failed to create department' };
            }
            return { ok: true, data };
        } catch (error) {
            console.error("Error creating department:", error);
            return { ok: false, message: 'Network error creating department' };
        }
    }

    export async function syncDesks() {
        try {
            const response = await fetch(`${BASE_URL}/api/desks/sync`, {
                method: 'POST',
                headers: getAuthHeaders()
            });
            const data = await response.json().catch(() => null);
            if (!response.ok) {
                return { ok: false, message: data?.message || 'Failed to sync desks' };
            }
            return { ok: true, createdCount: data?.createdCount ?? 0 };
        } catch (error) {
            console.error("Error syncing desks:", error);
            return { ok: false, message: 'Network error syncing desks' };
        }
    }

    export async function liftCluster(major, minor) {
        try {
            const response = await fetch(`${BASE_URL}/api/desks/lift/${major}/${minor}`, {
                method: 'POST',
                headers: getAuthHeaders()
            });
            return response.ok;
        } catch (error) {
            console.error("Error lifting cluster:", error);
            return false;
        }
    }

    export async function liftAllDesks() {
        try {
            const response = await fetch(`${BASE_URL}/api/desks/height`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify({ position_mm: 1320 })
            });
            return response.ok;
        } catch (error) {
            console.error('Error lifting all desks:', error);
            return false;
        }
    }

    export async function UpdateDepartmentEndTime(deptId, endTime){
        try {
            const response = await fetch(`${BASE_URL}/departments/${deptId}/end-time`, {
                method: 'PUT',
                headers: getAuthHeaders(),
                body: JSON.stringify(endTime)
            });
            const data = await response.json().catch(() => null);
            if (!response.ok) {
                return { ok: false, message: data?.message || 'Failed to update department end time' };
            }
            return { ok: true, data };
        } catch (error) {
            console.error("Error updating department end time:", error);
            return { ok: false, message: 'Network error updating department end time' };
        }
    }

    export async function UpdateDepartmentHeight(deptId, height){
        try {
            const response = await fetch(`${BASE_URL}/departments/${deptId}/height`, {
                method: 'PUT',
                headers: getAuthHeaders(),
                body: JSON.stringify(Number(height))
            });
            const data = await response.json().catch(() => null);
            if (!response.ok) {
                return { ok: false, message: data?.message || 'Failed to update department height' };
            }
            return { ok: true, data };
        } catch (error) {
            console.error("Error updating department height:", error);
            return { ok: false, message: 'Network error updating department height' };
        }
    }