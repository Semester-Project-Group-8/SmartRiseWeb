import { useState, useEffect } from 'react';
import {
    getDesks,
    getUserById,
    getDepartments,
    getAllUsers,
    updateDeskMinorMajor,
    assignDesk,
    unassignDesk
} from '../services/api';
import { getAdminDepartments, getDeskDepartmentId } from '../services/adminDepRights';
import './AdminAllDesks.css';

function AdminAllDesks() {
    const [desks, setDesks] = useState([]);
    const [selectedDesk, setSelectedDesk] = useState(null);
    const [ownedDepartments, setOwnedDepartments] = useState([]);
    const [manageableUsers, setManageableUsers] = useState([]);
    const [usersMap, setUsersMap] = useState({});
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        async function loadData() {
            setIsLoading(true);

            const [fetchedDesks, fetchedDepartments, users] = await Promise.all([
                getDesks(),
                getDepartments(),
                getAllUsers()
            ]);

            const safeDesks = Array.isArray(fetchedDesks) ? fetchedDesks : [];
            const safeDepts = Array.isArray(fetchedDepartments) ? fetchedDepartments : [];
            const safeUsers = Array.isArray(users) ? users : [];

            const adminDepts = getAdminDepartments(safeDepts, safeUsers);
            const ownedDeptIds = new Set(adminDepts.map((d) => d.id));

            const scopedDesks = safeDesks
                .filter((desk) => {
                    const deptId = getDeskDepartmentId(desk);
                    return deptId && ownedDeptIds.has(deptId);
                })
                .sort((a, b) => a.id.localeCompare(b.id));

            // Exclude people assigned to desks in other admins' departments
            const usersInOtherDepts = new Set(
                safeDesks
                    .filter((d) => {
                        const deptId = getDeskDepartmentId(d);
                        return d.employeeId && deptId && !ownedDeptIds.has(deptId);
                    })
                    .map((d) => d.employeeId)
            );

            // Exclude admins who belong to other departments
            const otherDeptAdmins = new Set(
                safeDepts
                    .filter((d) => d.adminId && !ownedDeptIds.has(d.id))
                    .map((d) => d.adminId)
            );

            const scopedUsers = safeUsers.filter((u) => {
                if (usersInOtherDepts.has(u.id)) return false;
                if (otherDeptAdmins.has(u.id)) return false;
                if (u.departmentId && !ownedDeptIds.has(u.departmentId)) return false;
                return true;
            });

            const userDictionary = {};
            safeUsers.forEach((u) => {
                userDictionary[u.id] = u;
            });

            for (const desk of scopedDesks) {
                if (desk.employeeId && !userDictionary[desk.employeeId]) {
                    const user = await getUserById(desk.employeeId);
                    if (user) userDictionary[desk.employeeId] = user;
                }
            }

            setOwnedDepartments(adminDepts);
            setDesks(scopedDesks);
            setManageableUsers(scopedUsers);
            setUsersMap(userDictionary);
            setIsLoading(false);
        }

        loadData();
    }, []);

    if (isLoading) {
        return (
            <div className="admin-container">
                <h2 className="page-title">Loading desks from database...</h2>
            </div>
        );
    }

    const deptLabel =
        ownedDepartments.length > 0
            ? ownedDepartments.map((d) => `Dept ${d.major}`).join(', ')
            : 'No department assigned';

    return (
        <div className="admin-container">
            <h2 className="page-title">
                Currently you have {desks.length} {desks.length === 1 ? 'Desk' : 'Desks'} ({deptLabel})
            </h2>

            {ownedDepartments.length === 0 ? (
                <div className="desk-card">
                    No department is linked to your admin account.
                </div>
            ) : desks.length === 0 ? (
                <div className="desk-card">
                    No desks are assigned to your department(s) yet.
                </div>
            ) : (
                <div className="desks-grid">
                    {desks.map((desk) => {
                        const assignedUser = desk.employeeId ? usersMap[desk.employeeId] : null;
                        const deskDeptId = getDeskDepartmentId(desk);
                        const deptMajor =
                            ownedDepartments.find((d) => d.id === deskDeptId)?.major ??
                            desk.department?.major ??
                            'Unassigned';

                        return (
                            <div key={desk.id} className="desk-card">
                                <h3 className="desk-name">
                                    Desk -
                                    <span className="desk-id"> {desk.externalDeskId || desk.id}</span>
                                </h3>

                                <hr className="divider" />

                                <div className="label">External ID: {desk.externalDeskId}</div>
                                <div className="label">Department: {deptMajor}</div>
                                <div className="label">Cluster: {desk.minor ?? 'Unassigned'}</div>
                                <div className="label">Assigned to</div>

                                <div className="user-row">
                                    <div className="profile-logo">
                                        {assignedUser ? assignedUser.name.charAt(0) : '?'}
                                    </div>
                                    <div className="user-name">
                                        {assignedUser ? assignedUser.name : 'Unassigned'}
                                    </div>
                                </div>

                                <button
                                    className="edit-button"
                                    onClick={() => setSelectedDesk(desk)}
                                >
                                    Edit Desk Information
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {selectedDesk && (
                <EditDeskModal
                    desk={selectedDesk}
                    desks={desks}
                    departments={ownedDepartments}
                    users={manageableUsers}
                    onClose={() => setSelectedDesk(null)}
                />
            )}
        </div>
    );
}

function EditDeskModal({ desk, desks, departments, users, onClose }) {
    const [selectedDepartment, setSelectedDepartment] = useState(
        getDeskDepartmentId(desk) || ''
    );
    const [selectedUser, setSelectedUser] = useState(desk.employeeId || '');
    const [cluster, setCluster] = useState(desk.minor ?? '');

    const getUserCurrentDesk = (userId) =>
        desks.find((d) => d.employeeId === userId && d.id !== desk.id);

    const transferFromDesk = selectedUser ? getUserCurrentDesk(selectedUser) : null;

    async function handleSave() {
        if (!selectedDepartment) {
            alert('Please select a department');
            return;
        }

        if (cluster === '' || cluster === null) {
            alert('Please enter a cluster number');
            return;
        }

        const department = departments.find((d) => d.id === selectedDepartment);
        if (!department) {
            alert('Department not found');
            return;
        }

        const updateResult = await updateDeskMinorMajor(desk.id, {
            major: department.major,
            minor: Number(cluster)
        });

        if (!updateResult) {
            alert('Failed to update desk');
            return;
        }

        const previousUser = desk.employeeId || '';

        if (selectedUser !== previousUser) {
            if (previousUser) {
                const unassignResult = await unassignDesk(desk.id, previousUser);
                if (!unassignResult) {
                    alert('Failed to unassign previous user');
                    return;
                }
            }

            if (selectedUser) {
                const assignResult = await assignDesk(desk.id, selectedUser);
                if (!assignResult) {
                    alert('Failed to assign user');
                    return;
                }
            }
        }

        alert(
            transferFromDesk
                ? 'Employee transferred to new desk with their settings'
                : 'Desk updated successfully'
        );
        window.location.reload();
    }

    return (
        <div className="modal-overlay">
            <div className="modal-card">
                <h2>Edit Desk Information</h2>
                <h4>ID: {desk.id}</h4>
                <div className="label">External ID: {desk.externalDeskId}</div>

                <hr className="divider" />

                <div className="section-label">Department</div>
                <select
                    className="modal-select"
                    value={selectedDepartment}
                    onChange={(e) => setSelectedDepartment(e.target.value)}
                >
                    <option value="">Select Department</option>
                    {[...departments]
                        .sort((a, b) => a.major - b.major)
                        .map((department) => (
                            <option key={department.id} value={department.id}>
                                Department {department.major}
                            </option>
                        ))}
                </select>

                <div className="section-label">Cluster Number</div>
                <input
                    className="minor-input"
                    type="number"
                    value={cluster}
                    onChange={(e) => setCluster(e.target.value)}
                />

                <div className="section-label">Assigned User</div>
                <select
                    className="modal-select"
                    value={selectedUser}
                    onChange={(e) => setSelectedUser(e.target.value)}
                >
                    <option value="">Unassigned</option>
                    {[...users]
                        .sort((a, b) => a.name.localeCompare(b.name))
                        .map((user) => {
                            const existingDesk = getUserCurrentDesk(user.id);
                            return (
                                <option key={user.id} value={user.id}>
                                    {existingDesk
                                        ? `${user.name} (Move from Desk ${existingDesk.externalDeskId || existingDesk.id})`
                                        : user.name}
                                </option>
                            );
                        })}
                </select>

                {transferFromDesk && (
                    <div className="label">
                        Will transfer from Desk {transferFromDesk.externalDeskId || transferFromDesk.id} and keep height settings.
                    </div>
                )}

                <div className="action-row">
                    <button className="accept-button" onClick={handleSave}>
                        Save
                    </button>
                    <button className="reject-button" onClick={onClose}>
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}

export default AdminAllDesks;
