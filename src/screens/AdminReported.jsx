import { useState, useEffect } from 'react';
import {
    getReports,
    deleteReport,
    getDesks,
    getDepartments,
    getAllUsers
} from '../services/api';
import { getAdminDepartments, getDeskDepartmentId } from '../services/adminDepRights';
import './AdminReported.css';

function formatReportTime(timestamp) {
    if (!timestamp) return null;
    const date = new Date(timestamp);
    if (isNaN(date.getTime()) || date.getFullYear() <= 1) return null;
    return date.toLocaleString();
}

function AdminReported() {
    const [issues, setIssues] = useState([]);
    const [desksById, setDesksById] = useState({});
    const [departmentsById, setDepartmentsById] = useState({});
    const [usersById, setUsersById] = useState({});
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState(null);

    useEffect(() => {
        async function loadData() {
            const [reportsData, desksData, departmentsData, usersData] = await Promise.all([
                getReports(),
                getDesks(),
                getDepartments(),
                getAllUsers()
            ]);

            const safeReports = Array.isArray(reportsData) ? reportsData : [];
            const safeDesks = Array.isArray(desksData) ? desksData : [];
            const safeDepts = Array.isArray(departmentsData) ? departmentsData : [];
            const safeUsers = Array.isArray(usersData) ? usersData : [];

            const deskMap = {};
            safeDesks.forEach((d) => {
                deskMap[d.id] = d;
            });

            const deptMap = {};
            safeDepts.forEach((dept) => {
                deptMap[dept.id] = dept;
            });

            const userMap = {};
            safeUsers.forEach((u) => {
                userMap[u.id] = u;
            });

            const adminDepts = getAdminDepartments(safeDepts, safeUsers);
            const ownedDeptIds = new Set(adminDepts.map((d) => d.id));

            const scopedReports = safeReports.filter((issue) => {
                const desk = {
                    ...(issue.desk || {}),
                    ...(deskMap[issue.deskId] || {})
                };
                const deptId = getDeskDepartmentId(desk);
                return Boolean(deptId && ownedDeptIds.has(deptId));
            });

            setDesksById(deskMap);
            setDepartmentsById(deptMap);
            setUsersById(userMap);
            setIssues(scopedReports);
            setLoading(false);
        }

        loadData();
    }, []);

    async function handleResolve(reportId) {
        setDeletingId(reportId);
        const success = await deleteReport(reportId);
        if (success) {
            setIssues((prev) => prev.filter((item) => item.id !== reportId));
        }
        setDeletingId(null);
    }

    if (loading) {
        return <div className="admin-container">Loading reported issues...</div>;
    }

    return (
        <div className="admin-container">
            <h2 className="page-title">
                Currently you have {issues.length} {issues.length === 1 ? 'issue' : 'issues'} reported
            </h2>

            {issues.length === 0 ? (
                <div className="issue-card">
                    <div className="issue-empty">No issues reported right now.</div>
                </div>
            ) : (
                <div className="issues-list">
                    {issues.map((issue) => {
                        const desk = {
                            ...(issue.desk || {}),
                            ...(desksById[issue.deskId] || {})
                        };
                        const hasDesk = Object.keys(desk).length > 0;
                        const department =
                            desk.department ||
                            (desk.departmentId ? departmentsById[desk.departmentId] : null);
                        const employee = issue.employee || usersById[issue.employeeId];

                        const deskLabel = desk.externalDeskId?.trim()
                            ? desk.externalDeskId
                            : `Desk (${issue.deskId?.slice(0, 8) || 'Unknown'})`;

                        const hasCluster = hasDesk && desk.minor != null;
                        const hasDepartment = department?.major != null;

                        const reporterName = employee?.name || employee?.email || null;
                        const reporterEmail =
                            employee?.name && (employee?.email || employee?.userMail)
                                ? employee.email || employee.userMail
                                : null;
                        const formattedTime = formatReportTime(issue.reportTime);
                        const description = issue.description_Text ?? issue.descriptionText ?? '';

                        return (
                            <div key={issue.id} className="issue-card">
                                <div className="issue-header">
                                    <div>
                                        <h3 className="desk-name">{deskLabel}</h3>
                                        <div className="issue-badges">
                                            <span className={`issue-badge ${hasCluster ? 'issue-badge-cluster' : 'issue-badge-muted'}`}>
                                                {hasCluster
                                                    ? `Cluster #${desk.minor} (Minor ${desk.minor})`
                                                    : 'No cluster assigned'}
                                            </span>
                                            <span className={`issue-badge ${hasDepartment ? 'issue-badge-dept' : 'issue-badge-muted'}`}>
                                                {hasDepartment
                                                    ? `Dept Major ${department.major}`
                                                    : 'No department'}
                                            </span>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        className="resolve-btn"
                                        onClick={() => handleResolve(issue.id)}
                                        disabled={deletingId === issue.id}
                                    >
                                        {deletingId === issue.id ? 'Removing...' : 'Mark Resolved'}
                                    </button>
                                </div>

                                {(reporterName || formattedTime) && (
                                    <div className="issue-meta">
                                        {reporterName && (
                                            <span>
                                                Reported by <strong>{reporterName}</strong>
                                                {reporterEmail ? ` (${reporterEmail})` : ''}
                                            </span>
                                        )}
                                        {reporterName && formattedTime && <span>{' \u00B7 '}</span>}
                                        {formattedTime && <span>{formattedTime}</span>}
                                    </div>
                                )}

                                <hr className="divider" />

                                {issue.title && (
                                    <div className="issue-section">
                                        <div className="label">Title</div>
                                        <div className="issue-title-text">{issue.title}</div>
                                    </div>
                                )}

                                <div className="issue-section">
                                    <div className="label">Reported issue</div>
                                    <div className="issue-text">{description || 'No description provided.'}</div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default AdminReported;
