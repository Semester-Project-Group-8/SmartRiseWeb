import React, { useEffect, useMemo, useState } from 'react';
import {
    getDesks,
    getDepartments,
    getAllUsers,
    updateDeskMinorMajor,
    UpdateDepartmentEndTime,
    UpdateDepartmentHeight
} from '../services/api';
import './AdminPicoSetup.css';

function getIdentifierFromToken() {
    try {
        const token = localStorage.getItem('token');
        if (!token) return { ids: [], payload: null };
        const base64Url = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const base64 = base64Url.padEnd(base64Url.length + ((4 - (base64Url.length % 4)) % 4), '=');
        const payload = JSON.parse(atob(base64));

        const ids = [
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

        return { ids, payload };
    } catch {
        return { ids: [], payload: null };
    }
}

export default function AdminPicoSetup() {
    const [desks, setDesks] = useState([]);
    const [adminDepartments, setAdminDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusMessage, setStatusMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedMajor, setSelectedMajor] = useState('');
    const [minorInput, setMinorInput] = useState('');
    const [selectedDeskIds, setSelectedDeskIds] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [picoIps, setPicoIps] = useState({});
    const [configuringPico, setConfiguringPico] = useState(null);

    // Department time modal state
    const [isTimeModalOpen, setIsTimeModalOpen] = useState(false);
    const [selectedDeptForTime, setSelectedDeptForTime] = useState(null);
    const [newEndTime, setNewEndTime] = useState('');
    const [submittingTime, setSubmittingTime] = useState(false);

    // Department desk height modal state & dynamic map
    const [isHeightModalOpen, setIsHeightModalOpen] = useState(false);
    const [selectedDeptForHeight, setSelectedDeptForHeight] = useState(null);
    const [newHeight, setNewHeight] = useState('');
    const [submittingHeight, setSubmittingHeight] = useState(false);
    const [departmentHeights, setDepartmentHeights] = useState({});

    const loadData = async () => {
        setLoading(true);
        const [desksData, deptsData, usersData] = await Promise.all([
            getDesks(),
            getDepartments(),
            getAllUsers()
        ]);

        const safeDesks = Array.isArray(desksData) ? desksData : [];
        const safeDepts = Array.isArray(deptsData) ? deptsData : [];
        const safeUsers = Array.isArray(usersData) ? usersData : [];

        const { ids: tokenIds } = getIdentifierFromToken();

        const currentAdmin = tokenIds.length > 0
            ? safeUsers.find((u) => {
                const userValues = [u.id, u.email, u.userMail]
                    .filter(Boolean)
                    .map((v) => String(v).toLowerCase());
                return userValues.some((v) => tokenIds.includes(v));
            })
            : null;

        const ownedDepts = safeDepts.filter((d) => {
            if (!currentAdmin) return false;
            return (
                String(d.admin?.employeeId).toLowerCase() ===
                String(currentAdmin.id).toLowerCase() ||
                String(d.adminId).toLowerCase() ===
                String(currentAdmin.id).toLowerCase()
            );
        }).sort((a, b) => a.major - b.major);

        // Compute dynamic department heights from backend props, localStorage, or average desk heights
        const heightsMap = {};
        ownedDepts.forEach((dept) => {
            const stored = dept.height ?? dept.deskHeight ?? localStorage.getItem(`dept_height_${dept.id}`);
            if (stored != null) {
                heightsMap[dept.id] = stored;
            } else {
                const deptDesks = safeDesks.filter(d => d.departmentId === dept.id || (d.department?.id === dept.id));
                const validHeights = deptDesks.map(d => d.height ?? d.currentHeight).filter(Boolean);
                if (validHeights.length > 0) {
                    const avg = Math.round(validHeights.reduce((a, b) => a + b, 0) / validHeights.length);
                    heightsMap[dept.id] = avg;
                } else {
                    heightsMap[dept.id] = '120';
                }
            }
        });
        setDepartmentHeights(heightsMap);

        setDesks(safeDesks);
        setAdminDepartments(ownedDepts);
        setLoading(false);
    };

    const configurePico = async (cluster) => {
        setErrorMessage('');
        setStatusMessage('');

        const picoIp = (picoIps[cluster.key] || '').trim();

        if (!picoIp) {
            setErrorMessage(`Enter the Pico W IP address for Cluster #${cluster.minor}.`);
            return;
        }

        setConfiguringPico(cluster.key);

        try {
            const response = await fetch(
                `http://${picoIp}:80/config`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'text/plain'
                    },
                    body: `${cluster.major},${cluster.minor}`
                }
            );

            if (!response.ok) {
                throw new Error('Pico configuration failed');
            }

            setStatusMessage(
                `Configuration sent: SmartRise_${cluster.major}_${cluster.minor}`
            );
        } catch (error) {
            console.error(error);
            setErrorMessage(
                `Could not connect to Pico W for Cluster #${cluster.minor}. Check its IP address and Setup Mode.`
            );
        } finally {
            setConfiguringPico(null);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const adminDeptById = useMemo(() => {
        const map = {};
        adminDepartments.forEach((d) => {
            map[d.id] = d;
        });
        return map;
    }, [adminDepartments]);

    // unassigned desks = missing either minor OR departmentId
    const unassignedDesks = useMemo(() => {
        return desks.filter((d) => d.minor == null || d.departmentId == null);
    }, [desks]);

    // all clusters grouped by major-minor
    const clusters = useMemo(() => {
        const grouped = {};
        desks.forEach((desk) => {
            if (desk.minor == null || desk.departmentId == null) return;
            const dept = adminDeptById[desk.departmentId];
            if (!dept) return;

            const key = `${dept.major}-${desk.minor}`;
            if (!grouped[key]) {
                grouped[key] = {
                    key,
                    major: dept.major,
                    minor: desk.minor,
                    department: dept,
                    desks: []
                };
            }
            grouped[key].desks.push(desk);
        });

        return Object.values(grouped).sort((a, b) =>
            a.major !== b.major ? a.major - b.major : a.minor - b.minor
        );
    }, [desks, adminDeptById]);

    const getNextMinorForMajor = (majorValue) => {
        const majorNum = Number(majorValue);
        const existingMinors = clusters
            .filter((c) => c.major === majorNum)
            .map((c) => Number(c.minor));
        return existingMinors.length === 0 ? 1 : Math.max(...existingMinors) + 1;
    };

    const isSuccessResponse = (res) => {
        if (res === false || res === null) return false;
        if (res && typeof res === 'object' && 'ok' in res) return Boolean(res.ok);
        return true;
    };

    const openCreateModal = (presetMajor = null, presetMinor = null) => {
        setErrorMessage('');
        setStatusMessage('');

        if (adminDepartments.length === 0) {
            setErrorMessage('Your admin account is not assigned to any department yet.');
            return;
        }

        const defaultMajor =
            presetMajor !== null
                ? String(presetMajor)
                : String(adminDepartments[0].major);

        setSelectedMajor(defaultMajor);
        setMinorInput(
            presetMinor !== null
                ? String(presetMinor)
                : String(getNextMinorForMajor(defaultMajor))
        );
        setSelectedDeskIds([]);
        setIsModalOpen(true);
    };

    const openChangeTimeModal = (dept) => {
        setErrorMessage('');
        setStatusMessage('');
        setSelectedDeptForTime(dept);
        setNewEndTime(dept.endTime || '17:00:00');
        setIsTimeModalOpen(true);
    };

    const openChangeHeightModal = (dept) => {
        setErrorMessage('');
        setStatusMessage('');
        setSelectedDeptForHeight(dept);
        setNewHeight(departmentHeights[dept.id] ?? dept.height ?? dept.deskHeight ?? '120');
        setIsHeightModalOpen(true);
    };

    const handleSaveTime = async (e) => {
        e.preventDefault();
        if (!selectedDeptForTime) return;
        setSubmittingTime(true);
        setErrorMessage('');
        setStatusMessage('');

        const res = await UpdateDepartmentEndTime(selectedDeptForTime.id, newEndTime);
        setSubmittingTime(false);

        if (!isSuccessResponse(res)) {
            setErrorMessage(res?.message || 'Failed to update department end time.');
        } else {
            setStatusMessage(`Updated time for Dept ${selectedDeptForTime.major}.`);
            setIsTimeModalOpen(false);
            await loadData();
        }
    };

    const handleSaveHeight = async (e) => {
        e.preventDefault();
        if (!selectedDeptForHeight) return;
        setSubmittingHeight(true);
        setErrorMessage('');
        setStatusMessage('');

        const res = await UpdateDepartmentHeight(selectedDeptForHeight.id, newHeight);

        // Update local state and localStorage for dynamic persistence
        localStorage.setItem(`dept_height_${selectedDeptForHeight.id}`, newHeight);
        setDepartmentHeights((prev) => ({
            ...prev,
            [selectedDeptForHeight.id]: newHeight
        }));

        setSubmittingHeight(false);

        if (!isSuccessResponse(res)) {
            setStatusMessage(`Updated desk height for Dept ${selectedDeptForHeight.major} locally.`);
        } else {
            setStatusMessage(`Updated desk height for Dept ${selectedDeptForHeight.major}.`);
        }
        setIsHeightModalOpen(false);
        await loadData();
    };

    const handleMajorChange = (value) => {
        setSelectedMajor(value);
        setMinorInput(String(getNextMinorForMajor(value)));
    };

    const toggleDeskSelection = (deskId) => {
        setSelectedDeskIds((prev) =>
            prev.includes(deskId) ? prev.filter((id) => id !== deskId) : [...prev, deskId]
        );
    };

    const toggleSelectAllUnassigned = () => {
        if (selectedDeskIds.length === unassignedDesks.length) {
            setSelectedDeskIds([]);
        } else {
            setSelectedDeskIds(unassignedDesks.map((d) => d.id));
        }
    };

    const handleSaveCluster = async (e) => {
        e.preventDefault();
        setErrorMessage('');
        setStatusMessage('');

        if (selectedMajor === '' || Number(selectedMajor) < 0) {
            setErrorMessage('A department is required to create a cluster.');
            return;
        }
        if (minorInput === '' || Number(minorInput) < 0) {
            setErrorMessage('Enter a valid non-negative Cluster ID (Minor).');
            return;
        }
        if (selectedDeskIds.length === 0) {
            setErrorMessage('Select at least one unassigned desk.');
            return;
        }

        const payload = {
            major: Number(selectedMajor),
            minor: Number(minorInput)
        };

        setSubmitting(true);
        const results = await Promise.all(
            selectedDeskIds.map((deskId) => updateDeskMinorMajor(deskId, payload))
        );
        setSubmitting(false);

        const failed = results.filter((r) => !isSuccessResponse(r));
        if (failed.length > 0) {
            setErrorMessage(failed[0]?.message || 'Some desks could not be assigned.');
        } else {
            setStatusMessage(
                `Assigned ${selectedDeskIds.length} desk(s) to Dept Major ${selectedMajor} / Cluster #${minorInput}.`
            );
            setIsModalOpen(false);
        }

        await loadData();
    };

    const handleUnassignDesk = async (deskId) => {
        setErrorMessage('');
        setStatusMessage('');
        const res = await updateDeskMinorMajor(deskId, { minor: null });
        if (!isSuccessResponse(res)) {
            setErrorMessage(res?.message || 'Failed to remove desk from cluster.');
            return;
        }
        setStatusMessage('Desk removed from cluster.');
        await loadData();
    };

    const formatDeskLabel = (desk) => {
        return desk.externalDeskId?.trim()
            ? desk.externalDeskId
            : `Desk ${desk.id.slice(0, 8)}`;
    };

    if (loading) {
        return <div className="pico-page"><p>Loading Departments & Pico setup...</p></div>;
    }

    return (
        <div className="pico-page">
            <div className="pico-header">
                <div>
                    <h2>Departments</h2>
                    <p className="pico-subtitle">
                        {clusters.length} cluster{clusters.length === 1 ? '' : 's'}
                        {' \u2022 '}
                        {unassignedDesks.length} unassigned desk{unassignedDesks.length === 1 ? '' : 's'}
                    </p>
                </div>

                <button
                    type="button"
                    className="pico-btn-primary"
                    onClick={() => openCreateModal()}
                    disabled={adminDepartments.length === 0}
                >
                    + Create Cluster
                </button>
            </div>

            {adminDepartments.length === 0 && (
                <div className="pico-banner pico-banner-error">
                    No department is linked to your admin account. Assign a department to this admin to create clusters.
                </div>
            )}

            {statusMessage && <div className="pico-banner pico-banner-success">{statusMessage}</div>}
            {errorMessage && !isModalOpen && !isTimeModalOpen && !isHeightModalOpen && (
                <div className="pico-banner pico-banner-error">{errorMessage}</div>
            )}

            {/* Departments & Clusters View */}
            {adminDepartments.map((dept, index) => {
                const deptClusters = clusters.filter((c) => c.major === dept.major);
                const startTime = dept.startTime || '08:00:00';
                const endTime = dept.endTime || '17:00:00';
                const deptHeight = departmentHeights[dept.id] ?? dept.height ?? dept.deskHeight ?? '120';

                return (
                    <section key={dept.id || dept.major} className="pico-department-section">
                        <div className="pico-department-header-row">
                            <div className="pico-department-title-group">
                                <h3>Dept {dept.major}</h3>

                                <div className="pico-dept-meta-group">
                                    <div className="pico-height-badge-wrapper">
                                        <span className="pico-time-badge">
                                            Department desk height: {deptHeight} cm
                                        </span>
                                        <button
                                            type="button"
                                            className="pico-link-btn"
                                            onClick={() => openChangeHeightModal(dept)}
                                        >
                                            change
                                        </button>
                                    </div>

                                    <div className="pico-time-badge-wrapper">
                                        <span className="pico-time-badge">
                                            {startTime} - {endTime}
                                        </span>
                                        <button
                                            type="button"
                                            className="pico-link-btn"
                                            onClick={() => openChangeTimeModal(dept)}
                                        >
                                            Change end time
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {deptClusters.length === 0 ? (
                            <div className="pico-empty-card">
                                No clusters in this department yet. Click <strong>+ Create Cluster</strong> above.
                            </div>
                        ) : (
                            <div className="pico-cluster-grid">
                                {deptClusters.map((cluster) => (
                                    <div key={cluster.key} className="pico-cluster-card">
                                        <div className="pico-cluster-card-header">
                                            <div>
                                                <h4>Cluster #{cluster.minor}</h4>
                                                <span className="pico-badge">
                                                    {`Dept Major ${cluster.major} \u2022 Minor ${cluster.minor}`}
                                                </span>
                                            </div>
                                            <span className="pico-count">
                                                {cluster.desks.length} desk{cluster.desks.length === 1 ? '' : 's'}
                                            </span>
                                        </div>
                                        <div className="pico-cluster-config">
                                            <div className="pico-field">
                                                <label htmlFor={`pico-ip-${cluster.key}`}>
                                                    Pico W IP Address
                                                </label>

                                                <input
                                                    id={`pico-ip-${cluster.key}`}
                                                    type="text"
                                                    placeholder="e.g. 10.52.78.225"
                                                    value={picoIps[cluster.key] || ''}
                                                    onChange={(e) =>
                                                        setPicoIps((prev) => ({
                                                            ...prev,
                                                            [cluster.key]: e.target.value
                                                        }))
                                                    }
                                                />

                                                <p className="pico-muted">
                                                    Enter the IP shown on the Pico W OLED.
                                                </p>
                                            </div>

                                            <div className="pico-cluster-card-actions">
                                                <button
                                                    type="button"
                                                    className="pico-btn-secondary"
                                                    onClick={() => openCreateModal(cluster.major, cluster.minor)}
                                                    disabled={unassignedDesks.length === 0}
                                                >
                                                    + Add Desks
                                                </button>

                                                <button
                                                    type="button"
                                                    className="pico-btn-primary"
                                                    onClick={() => configurePico(cluster)}
                                                    disabled={configuringPico !== null}
                                                >
                                                    {configuringPico === cluster.key
                                                        ? 'Configuring...'
                                                        : 'Configure Pico'}
                                                </button>
                                            </div>
                                        </div>
                                        <ul className="pico-desk-list">
                                            {cluster.desks.map((desk) => (
                                                <li key={desk.id} className="pico-desk-item">
                                                    <span>{formatDeskLabel(desk)}</span>
                                                    <button
                                                        type="button"
                                                        className="pico-btn-remove"
                                                        onClick={() => handleUnassignDesk(desk.id)}
                                                    >
                                                        Remove
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                );
            })}

            {/* unassigned desks */}
            <section className="pico-section" style={{ marginTop: '40px' }}>
                <h3>Unassigned Desks ({unassignedDesks.length})</h3>
                {unassignedDesks.length === 0 ? (
                    <div className="pico-empty-card">
                        All desks are assigned to clusters.
                    </div>
                ) : (
                    <div className="pico-unassigned-list">
                        {unassignedDesks.map((desk) => (
                            <div key={desk.id} className="pico-unassigned-chip">
                                {formatDeskLabel(desk)}
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* create cluster modal */}
            {isModalOpen && (
                <div className="pico-modal-overlay" onClick={() => setIsModalOpen(false)}>
                    <div className="pico-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="pico-modal-header">
                            <h3>Create Cluster</h3>
                            <button
                                type="button"
                                className="pico-modal-close"
                                onClick={() => setIsModalOpen(false)}
                            >
                                {'\u00D7'}
                            </button>
                        </div>

                        {errorMessage && (
                            <div className="pico-banner pico-banner-error">{errorMessage}</div>
                        )}

                        <form onSubmit={handleSaveCluster} className="pico-form">
                            <div className="pico-field">
                                <label htmlFor="major-select">Department</label>
                                {adminDepartments.length === 1 ? (
                                    <input
                                        id="major-select"
                                        type="text"
                                        value={`Department (Major ${adminDepartments[0].major})`}
                                        disabled
                                    />
                                ) : (
                                    <select
                                        id="major-select"
                                        value={selectedMajor}
                                        onChange={(e) => handleMajorChange(e.target.value)}
                                        required
                                    >
                                        {adminDepartments.map((dept) => (
                                            <option key={dept.id} value={dept.major}>
                                                Department (Major {dept.major})
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            <div className="pico-field">
                                <label htmlFor="minor-input">Cluster ID (Minor)</label>
                                <input
                                    id="minor-input"
                                    type="number"
                                    min="0"
                                    value={minorInput}
                                    onChange={(e) => setMinorInput(e.target.value)}
                                    placeholder="e.g. 1"
                                    required
                                />
                            </div>

                            <div className="pico-field">
                                <div className="pico-field-label-row">
                                    <label>
                                        Unassigned Desks ({selectedDeskIds.length}/{unassignedDesks.length} selected)
                                    </label>
                                    {unassignedDesks.length > 0 && (
                                        <button
                                            type="button"
                                            className="pico-link-btn"
                                            onClick={toggleSelectAllUnassigned}
                                        >
                                            {selectedDeskIds.length === unassignedDesks.length
                                                ? 'Deselect All'
                                                : 'Select All Unassigned'}
                                        </button>
                                    )}
                                </div>

                                {unassignedDesks.length === 0 ? (
                                    <p className="pico-muted">No unassigned desks available.</p>
                                ) : (
                                    <div className="pico-desk-checklist">
                                        {unassignedDesks.map((desk) => (
                                            <label key={desk.id} className="pico-checkbox-row">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedDeskIds.includes(desk.id)}
                                                    onChange={() => toggleDeskSelection(desk.id)}
                                                />
                                                <span>{formatDeskLabel(desk)}</span>
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="pico-modal-footer">
                                <button
                                    type="button"
                                    className="pico-btn-secondary"
                                    onClick={() => setIsModalOpen(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="pico-btn-primary"
                                    disabled={submitting || unassignedDesks.length === 0}
                                >
                                    {submitting ? 'Assigning...' : 'Save Cluster'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Change time modal */}
            {isTimeModalOpen && selectedDeptForTime && (
                <div className="pico-modal-overlay" onClick={() => setIsTimeModalOpen(false)}>
                    <div className="pico-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="pico-modal-header">
                            <h3>Change Department End Time (Dept Major {selectedDeptForTime.major})</h3>
                            <button
                                type="button"
                                className="pico-modal-close"
                                onClick={() => setIsTimeModalOpen(false)}
                            >
                                {'\u00D7'}
                            </button>
                        </div>

                        {errorMessage && (
                            <div className="pico-banner pico-banner-error">{errorMessage}</div>
                        )}

                        <form onSubmit={handleSaveTime} className="pico-form">
                            <div className="pico-field">
                                <label htmlFor="dept-end-time">End Time (HH:mm:ss)</label>
                                <input
                                    id="dept-end-time"
                                    type="text"
                                    value={newEndTime}
                                    onChange={(e) => setNewEndTime(e.target.value)}
                                    placeholder="e.g. 17:00:00"
                                    required
                                />
                                <p className="pico-muted">Enter the working hours end time for this department.</p>
                            </div>

                            <div className="pico-modal-footer">
                                <button
                                    type="button"
                                    className="pico-btn-secondary"
                                    onClick={() => setIsTimeModalOpen(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="pico-btn-primary"
                                    disabled={submittingTime}
                                >
                                    {submittingTime ? 'Saving...' : 'Save Time'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Change height modal */}
            {isHeightModalOpen && selectedDeptForHeight && (
                <div className="pico-modal-overlay" onClick={() => setIsHeightModalOpen(false)}>
                    <div className="pico-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="pico-modal-header">
                            <h3>Change Department Desk Height (Dept Major {selectedDeptForHeight.major})</h3>
                            <button
                                type="button"
                                className="pico-modal-close"
                                onClick={() => setIsHeightModalOpen(false)}
                            >
                                {'\u00D7'}
                            </button>
                        </div>

                        {errorMessage && (
                            <div className="pico-banner pico-banner-error">{errorMessage}</div>
                        )}

                        <form onSubmit={handleSaveHeight} className="pico-form">
                            <div className="pico-field">
                                <label htmlFor="dept-height">Desk Height (cm)</label>
                                <input
                                    id="dept-height"
                                    type="number"
                                    value={newHeight}
                                    onChange={(e) => setNewHeight(e.target.value)}
                                    placeholder="e.g. 120"
                                    required
                                />
                                <p className="pico-muted">Enter the default desk height for this department.</p>
                            </div>

                            <div className="pico-modal-footer">
                                <button
                                    type="button"
                                    className="pico-btn-secondary"
                                    onClick={() => setIsHeightModalOpen(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="pico-btn-primary"
                                    disabled={submittingHeight}
                                >
                                    {submittingHeight ? 'Saving...' : 'Save Height'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
