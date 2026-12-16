import { useState, useEffect } from 'react';
import {
    getPendingUsers,
    getDesks,
    getDepartments,
    getAllUsers,
    approveUser,
    rejectUser
} from '../services/api';
import { getAdminDepartments, getDeskDepartmentId } from '../services/adminDepRights';
import './AdminNewUsers.css';

const roles = ['Employee', 'Cleaner', 'Admin'];

function AdminNewUsers() {
    const [pendingUsers, setPendingUsers] = useState([]);
    const [availableDesks, setAvailableDesks] = useState([]);
    const [ownedDepartments, setOwnedDepartments] = useState([]);
    const [allDepartments, setAllDepartments] = useState([]);
    const [departmentsById, setDepartmentsById] = useState({});
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        async function loadData() {
            setIsLoading(true);

            const [pending, desks, departments, users] = await Promise.all([
                getPendingUsers(),
                getDesks(),
                getDepartments(),
                getAllUsers()
            ]);

            const safePending = Array.isArray(pending) ? pending : [];
            const safeDesks = Array.isArray(desks) ? desks : [];
            const safeDepts = Array.isArray(departments) ? departments : [];
            const safeUsers = Array.isArray(users) ? users : [];

            const adminDepts = getAdminDepartments(safeDepts, safeUsers);
            const ownedDeptIds = new Set(adminDepts.map((d) => d.id));

            const deptMap = {};
            safeDepts.forEach((d) => {
                deptMap[d.id] = d;
            });

            const scopedAvailableDesks = safeDesks.filter((desk) => {
                const deptId = getDeskDepartmentId(desk);
                return desk.employeeId === null && deptId && ownedDeptIds.has(deptId);
            });

            setPendingUsers(safePending);
            setAvailableDesks(scopedAvailableDesks);
            setOwnedDepartments(adminDepts);
            setAllDepartments(safeDepts);
            setDepartmentsById(deptMap);
            setIsLoading(false);
        }

        loadData();
    }, []);

    if (isLoading) {
        return (
            <div className="admin-container">
                <h2 className="page-title">Loading requests...</h2>
            </div>
        );
    }

    return (
        <div className="admin-container">
            <h2 className="page-title">You have {pendingUsers.length} new requests</h2>

            {ownedDepartments.length === 0 && (
                <div style={{ color: '#b91c1c', marginBottom: '16px' }}>
                    No department is linked to your admin account. You cannot assign employees or cleaners to a department yet.
                </div>
            )}

            {pendingUsers.map((user) => (
                <RequestCard
                    key={user.id}
                    user={user}
                    availableDesks={availableDesks}
                    ownedDepartments={ownedDepartments}
                    allDepartments={allDepartments}
                    departmentsById={departmentsById}
                />
            ))}
        </div>
    );
}

function RequestCard({
    user,
    availableDesks,
    ownedDepartments,
    allDepartments,
    departmentsById
}) {
    const [role, setRole] = useState('');
    const [selectedDesk, setSelectedDesk] = useState(null);
    const [selectedDepartments, setSelectedDepartments] = useState([]);

    function handleRoleSelect(nextRole) {
        setRole(nextRole);
        setSelectedDesk(null);
        setSelectedDepartments([]);
    }

    function toggleDepartment(departmentId) {
        setSelectedDepartments((current) =>
            current.includes(departmentId)
                ? current.filter((id) => id !== departmentId)
                : [...current, departmentId]
        );
    }

    async function handleReject() {
        const result = await rejectUser(user.id);
        if (result) {
            window.location.reload();
        }
    }

    async function handleAccept() {
        let approvalData;

        if (role === 'employee') {
            if (!selectedDesk) {
                alert('Select a desk');
                return;
            }
            approvalData = {
                role: 'default',
                deskId: selectedDesk
            };
        } else if (role === 'cleaner') {
            if (selectedDepartments.length === 0) {
                alert('Select at least one department');
                return;
            }
            approvalData = {
                role: 'cleaner',
                departmentIds: selectedDepartments
            };
        } else if (role === 'admin') {
            if (selectedDepartments.length === 0) {
                alert('Select at least one department');
                return;
            }
            approvalData = {
                role: 'admin',
                departmentIds: selectedDepartments
            };
        } else {
            alert('Select a role');
            return;
        }

        const result = await approveUser(user.id, approvalData);
        if (result) {
            window.location.reload();
        }
    }

    const displayedDepartments =
        role === 'admin'
            ? allDepartments.filter((department) => department.adminId == null)
            : ownedDepartments;

    return (
        <div className="request-card">
            <div className="user-info-row">
                <div className="profile-logo">{user.name.charAt(0)}</div>
                <div className="user-name">{user.name}</div>
            </div>

            <hr className="divider" />

            <div className="section-label">Assign Role</div>
            <div className="roles-row">
                {roles.map((r) => (
                    <button
                        key={r}
                        className={`role-button ${role === r.toLowerCase() ? 'selected' : ''}`}
                        onClick={() => handleRoleSelect(r.toLowerCase())}
                    >
                        {r}
                    </button>
                ))}
            </div>

            {role === 'employee' && (
                <div className="desks-section">
                    <div className="section-label">Assign Desk and Beacon</div>
                    <div className="desks-list">
                        {availableDesks.length > 0 ? (
                            availableDesks.map((desk) => {
                                const deptId = getDeskDepartmentId(desk);
                                const deptMajor =
                                    departmentsById[deptId]?.major ??
                                    desk.department?.major ??
                                    'Unassigned';

                                return (
                                    <button
                                        key={desk.id}
                                        className={`desk-select-button ${selectedDesk === desk.id ? 'selected' : ''
                                            }`}
                                        onClick={() => setSelectedDesk(desk.id)}
                                    >
                                        <div className="desk-title">
                                            {desk.externalDeskId || `Desk - ${desk.id}`}
                                        </div>
                                        <div className="desk-details">
                                            Department: {deptMajor} {'\u2022'} Cluster: {desk.minor ?? 'Unassigned'}
                                        </div>
                                    </button>
                                );
                            })
                        ) : (
                            <div style={{ color: '#666', fontSize: '14px' }}>
                                No available desks in your department(s).
                            </div>
                        )}
                    </div>
                </div>
            )}

            {(role === 'cleaner' || role === 'admin') && (
                <div className="desks-section">
                    <div className="section-label">Assign Departments</div>
                    <div className="desks-list">
                        {displayedDepartments.length > 0 ? (
                            displayedDepartments.map((department) => (
                                <button
                                    key={department.id}
                                    className={`desk-select-button ${selectedDepartments.includes(department.id)
                                            ? 'selected'
                                            : ''
                                        }`}
                                    onClick={() => toggleDepartment(department.id)}
                                >
                                    <div className="desk-title">
                                        Department {department.major}
                                    </div>
                                    <div className="desk-details">
                                        Start: {department.startTime}
                                        {' \u2022 '}
                                        End: {department.endTime}
                                    </div>
                                </button>
                            ))
                        ) : (
                            <div style={{ color: '#666', fontSize: '14px' }}>
                                {role === 'admin'
                                    ? 'No unassigned departments available.'
                                    : 'No departments linked to your admin account.'}
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div className="action-row">
                <button className="accept-button" onClick={handleAccept}>
                    Accept
                </button>
                <button className="reject-button" onClick={handleReject}>
                    Reject
                </button>
            </div>
        </div>
    );
}

export default AdminNewUsers;
