import { useState, useEffect } from 'react';
import { getReports, deleteReport, getDesks, getAllUsers } from '../services/api';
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
    const [usersById, setUsersById] = useState({});
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState(null);

    useEffect(() => {
        async function loadData() {
            const [reportsData, desksData, usersData] = await Promise.all([
                getReports(),
                getDesks(),
                getAllUsers()
            ]);

            const deskMap = {};
            (desksData || []).forEach((d) => {
                deskMap[d.id] = d;
            });

            const userMap = {};
            (usersData || []).forEach((u) => {
                userMap[u.id] = u;
            });

            setDesksById(deskMap);
            setUsersById(userMap);
            setIssues(reportsData || []);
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
                    <div className="issue-text">No issues reported right now.</div>
                </div>
            ) : (
                <div className="issues-list">
                    {issues.map((issue) => {
                        const desk = issue.desk || desksById[issue.deskId];
                        const employee = issue.employee || usersById[issue.employeeId];
                        const deskLabel = desk?.minor != null
                            ? `Desk ${desk.minor}`
                            : `Desk (${issue.deskId?.slice(0, 8) || 'Unknown'})`;
                        const reporterLabel = employee?.name || employee?.email || null;
                        const formattedTime = formatReportTime(issue.reportTime);
                        const description = issue.description_Text ?? issue.descriptionText ?? '';

                        return (
                            <div key={issue.id} className="issue-card">
                                <div className="issue-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                                    <h3 className="desk-name" style={{ margin: 0 }}>{deskLabel}</h3>
                                    <button
                                        className="resolve-btn"
                                        onClick={() => handleResolve(issue.id)}
                                        disabled={deletingId === issue.id}
                                        style={{
                                            padding: '6px 12px',
                                            borderRadius: '6px',
                                            border: 'none',
                                            cursor: deletingId === issue.id ? 'not-allowed' : 'pointer'
                                        }}
                                    >
                                        {deletingId === issue.id ? 'Removing...' : 'Mark Resolved'}
                                    </button>
                                </div>

                                {(reporterLabel || formattedTime) && (
                                    <div style={{ fontSize: '0.85rem', opacity: 0.75, marginTop: '4px' }}>
                                        {reporterLabel && <span>Reported by {reporterLabel}</span>}
                                        {reporterLabel && formattedTime && <span> · </span>}
                                        {formattedTime && <span>{formattedTime}</span>}
                                    </div>
                                )}

                                <hr className="divider" />

                                {issue.title && (
                                    <>
                                        <div className="label">Title</div>
                                        <div className="issue-text" style={{ fontWeight: 600, marginBottom: '8px' }}>
                                            {issue.title}
                                        </div>
                                    </>
                                )}

                                <div className="label">Reported issue</div>
                                <div className="issue-text">{description || 'No description provided.'}</div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default AdminReported;