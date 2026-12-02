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