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

import './AdminAllDesks.css';

function AdminAllDesks() {
    const [desks, setDesks] = useState([]);
    const [selectedDesk, setSelectedDesk] = useState(null);
    const [departments, setDepartments] = useState([]);
    const [allUsers, setAllUsers] = useState([]);

    const [usersMap, setUsersMap] = useState({});
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        async function loadData() {

            setIsLoading(true);

            const fetchedDesks = await getDesks();
            fetchedDesks.sort((a, b) =>
                a.id.localeCompare(b.id)
            );
            setDesks(fetchedDesks);

            const fetchedDepartments =
                await getDepartments();

            setDepartments(
                fetchedDepartments
            );

            const users =
                await getAllUsers();

            setAllUsers(users);

            const userDictionary = {};

            for (const desk of fetchedDesks) {

                if (
                    desk.employeeId &&
                    !userDictionary[desk.employeeId]
                ) {

                    const user =
                        await getUserById(
                            desk.employeeId
                        );

                    userDictionary[
                        desk.employeeId
                    ] = user;
                }
            }

            setUsersMap(userDictionary);

            setIsLoading(false);
        }

        loadData();
    }, []);

    if (isLoading) {
        return (
            <div className="admin-container">
                <h2 className="page-title">
                    Loading desks from database...
                </h2>
            </div>
        );
    }

    return (
        <div className="admin-container">

            <h2 className="page-title">
                Currently you have {desks.length} Desks
            </h2>

            <div className="desks-grid">

                {desks.map((desk) => {
                    console.log(desk);
                    const assignedUser =
                        desk.employeeId
                            ? usersMap[desk.employeeId]
                            : null;

                    return (

                        <div
                            key={desk.id}
                            className="desk-card"
                        >

                            <h3 className="desk-name">
                                Desk -
                                <span className="desk-id">
                                    {' '}
                                    {desk.id}
                                </span>
                            </h3>

                            <hr className="divider" />

                            <div className="label">
                                External ID: {desk.externalDeskId}
                            </div>

                            <div className="label">
                                Department:{
                                    departments.find(
                                        d => d.id === desk.departmentId
                                    )?.major ?? 'Unassigned'}
                            </div>

                            <div className="label">
                                Cluster:{' '}
                                {desk.minor ??
                                    'Unassigned'}
                            </div>

                            <div className="label">
                                Assigned to
                            </div>

                            <div className="user-row">

                                <div className="profile-logo">
                                    {assignedUser
                                        ? assignedUser.name.charAt(0)
                                        : '?'}
                                </div>

                                <div className="user-name">
                                    {assignedUser
                                        ? assignedUser.name
                                        : 'Unassigned'}
                                </div>

                            </div>

                            <button
                                className="edit-button"
                                onClick={() =>
                                    setSelectedDesk(desk)
                                }
                            >
                                Edit Desk Information
                            </button>

                        </div>

                    );
                })}

            </div>

            {selectedDesk && (

                <EditDeskModal
                    desk={selectedDesk}
                    departments={departments}
                    users={allUsers}
                    onClose={() =>
                        setSelectedDesk(null)
                    }
                />

            )}

        </div>
    );
}

function EditDeskModal({
    desk,
    departments,
    users,
    onClose
}) {

    const [selectedDepartment,
        setSelectedDepartment] =
        useState(
            desk.departmentId || ''
        );

    const [selectedUser,
        setSelectedUser] =
        useState(
            desk.employeeId || ''
        );

    const [cluster,
        setCluster] =
        useState(
            desk.minor ?? ''
        );
    async function handleUnassign() {

        if (!desk.employeeId) {
            alert('No user assigned');
            return;
        }

        const result =
            await unassignDesk(
                desk.id,
                desk.employeeId
            );

        if (!result) {
            alert(
                'Failed to unassign user'
            );
            return;
        }

        alert(
            'User unassigned successfully'
        );

        window.location.reload();
    }
    async function handleSave() {

        if (!selectedDepartment) {
            alert(
                'Please select a department'
            );
            return;
        }

        if (
            cluster === '' ||
            cluster === null
        ) {
            alert(
                'Please enter a cluster number'
            );
            return;
        }

        const department =
            departments.find(
                d =>
                    d.id ===
                    selectedDepartment
            );

        if (!department) {
            alert(
                'Department not found'
            );
            return;
        }

        const updateResult =
            await updateDeskMinorMajor(
                desk.id,
                {
                    major:
                        department.major,
                    minor:
                        Number(cluster)
                }
            );

        if (!updateResult) {
            alert(
                'Failed to update desk'
            );
            return;
        }

        if (selectedUser) {

            const assignResult =
                await assignDesk(
                    desk.id,
                    selectedUser
                );

            if (!assignResult) {
                alert(
                    'Failed to assign user'
                );
                return;
            }

        }
        else if (desk.employeeId) {

            const unassignResult =
                await unassignDesk(
                    desk.id,
                    desk.employeeId
                );

            if (!unassignResult) {
                alert(
                    'Failed to unassign user'
                );
                return;
            }
        }

        alert(
            'Desk updated successfully'
        );

        window.location.reload();
    }

    return (

        <div className="modal-overlay">

            <div className="modal-card">

                <h2>
                    Edit Desk Information
                </h2>

                <h4>
                    ID: {desk.id}
                </h4>

                <div className="label">
                    External ID:{' '}
                    {desk.externalDeskId}
                </div>

                <hr className="divider" />

                <div className="section-label">
                    Department
                </div>

                <select
                    className="modal-select"
                    value={selectedDepartment}
                    onChange={(e) =>
                        setSelectedDepartment(
                            e.target.value
                        )
                    }
                >
                    <option value="">
                        Select Department
                    </option>

                    {[...departments]
                        .sort(
                            (a, b) =>
                                a.major -
                                b.major
                        )
                        .map(
                            (
                                department
                            ) => (
                                <option
                                    key={
                                        department.id
                                    }
                                    value={
                                        department.id
                                    }
                                >
                                    Department{' '}
                                    {
                                        department.major
                                    }
                                    {' - '}
                                    {department
                                        .admin
                                        ?.name ??
                                        'No Admin'}
                                </option>
                            )
                        )}
                </select>

                <div className="section-label">
                    Cluster Number
                </div>

                <input
                    className="minor-input"
                    type="number"
                    value={cluster}
                    onChange={(e) =>
                        setCluster(
                            e.target.value
                        )
                    }
                />

                <div className="section-label">
                    Assigned User
                </div>

                <select
                    className="modal-select"
                    value={selectedUser}
                    onChange={(e) =>
                        setSelectedUser(
                            e.target.value
                        )
                    }
                >
                    <option value="">
                        Unassigned
                    </option>

                    {[...users]
                        .sort(
                            (a, b) =>
                                a.name.localeCompare(
                                    b.name
                                )
                        )
                        .map((user) => (
                            <option
                                key={user.id}
                                value={user.id}
                            >
                                {user.name}
                            </option>
                        ))}
                </select>

                <div className="action-row">

                    <button
                        className="accept-button"
                        onClick={handleSave}
                    >
                        Save
                    </button>

                    <button
                        className="reject-button"
                        onClick={onClose}
                    >
                        Cancel
                    </button>

                </div>

            </div>

        </div>

    );
}

export default AdminAllDesks;