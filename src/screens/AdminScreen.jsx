import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    getDesks,
    getPendingUsers,
    getDepartments,
    getAllUsers,
    getReports
} from '../services/api';
import { getAdminDepartments, getDeskDepartmentId } from '../services/adminDepRights';
import { getDesks, getPendingUsers, liftAllDesks } from '../services/api';

function AdminScreen() {
    const navigate = useNavigate();

    const [totalDesks, setTotalDesks] = useState(0);
    const [reportedIssuesCount, setReportedIssuesCount] = useState(0);
    const [pendingUsersCount, setPendingUsersCount] = useState(0);
    const [ownedDepartments, setOwnedDepartments] = useState([]);
    const [isLifting, setIsLifting] = useState(false);
    const [liftMessage, setLiftMessage] = useState('');

    useEffect(() => {
        async function loadDashboard() {
            const [desks, pending, departments, users, reports] = await Promise.all([
                getDesks(),
                getPendingUsers(),
                getDepartments(),
                getAllUsers(),
                getReports()
            ]);

            const safeDesks = Array.isArray(desks) ? desks : [];
            const safePending = Array.isArray(pending) ? pending : [];
            const safeReports = Array.isArray(reports) ? reports : [];

            const adminDepts = getAdminDepartments(departments, users);
            const ownedDeptIds = new Set(adminDepts.map((d) => d.id));

            const desksById = {};
            safeDesks.forEach((d) => {
                desksById[d.id] = d;
            });

            const scopedDesks = safeDesks.filter((d) => {
                const deptId = getDeskDepartmentId(d);
                return deptId && ownedDeptIds.has(deptId);
            });

            const scopedReports = safeReports.filter((issue) => {
                const desk = issue.desk || desksById[issue.deskId];
                const deptId = getDeskDepartmentId(desk);
                return deptId && ownedDeptIds.has(deptId);
            });

            setOwnedDepartments(adminDepts);
            setTotalDesks(scopedDesks.length);
            setReportedIssuesCount(scopedReports.length);
            setPendingUsersCount(safePending.length);
        }

        loadDashboard();
    }, []);

    async function handleLiftAllDesks() {
        setIsLifting(true);
        setLiftMessage('');

        try {
            const succeeded = await liftAllDesks();
            setLiftMessage(succeeded ? 'All desks lifted successfully.' : 'Failed to lift all desks.');
        } finally {
            setIsLifting(false);
        }
    }

    return (
        <div className="admin-container">
            <div className="header">
                <div>
                    <h1 className="welcome-text">Admin Dashboard</h1>
                    {ownedDepartments.length > 0 && (
                        <div style={{ fontSize: '14px', color: '#666', marginTop: '4px' }}>
                            Managing{' '}
                            {ownedDepartments.map((d) => `Department ${d.major}`).join(', ')}
                        </div>
                    )}
                </div>
                <button className="profile-button" onClick={() => navigate('/profile')}>
                    <span className="profile-letter">A</span>
                </button>
            </div>

            {pendingUsersCount > 0 && (
                <div className="waiting-banner">
                    <span className="waiting-text">
                        {pendingUsersCount} users waiting for approval
                    </span>
                    <button className="review-btn" onClick={() => navigate('/users')}>
                        Review
                    </button>
                </div>
            )}

            <div className="row">
                <div className="summary-card">
                    <div>Total Desks</div>
                    <div className="summary-number">{totalDesks}</div>
                </div>
                <div
                    className="summary-card"
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate('/reports')}
                >
                    <div>Reported Issues</div>
                    <div className="summary-number">{reportedIssuesCount}</div>
                </div>
            </div>

            <div className="row">
                <button className="manage-button" onClick={() => navigate('/desks')}>
                    <span className="manage-text">Manage Desks</span>
                </button>
                <button className="manage-button" onClick={() => navigate('/users')}>
                    <span className="manage-text">Manage Users</span>
                </button>
            </div>

            <button
                className="lift-button"
                onClick={handleLiftAllDesks}
                disabled={isLifting}
            >
                <span className="lift-text">
                    {isLifting ? 'Lifting Desks...' : 'Lift All Desks'}
                </span>
            </button>
            {liftMessage && <p className="lift-result" role="status">{liftMessage}</p>}
        </div>
    );
}

export default AdminScreen;
