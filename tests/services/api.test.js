import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    BASE_URL,
    getDesks,
    approveUser,
    updateDeskMinorMajor,
    assignDesk,
    createDepartment,
    syncDesks
} from '../../src/services/api';

function mockResponse({ ok = true, status = 200, body = null, invalidJson = false } = {}) {
    return {
        ok,
        status,
        json: invalidJson
            ? vi.fn().mockRejectedValue(new SyntaxError('Unexpected end of JSON input'))
            : vi.fn().mockResolvedValue(body)
    };
}

let fetchMock;

beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('getDesks', () => {
    it('returns the desk list fetched with the stored bearer token', async () => {
        localStorage.setItem('token', 'abc123');
        const desks = [{ id: 'desk-1' }, { id: 'desk-2' }];
        fetchMock.mockResolvedValue(mockResponse({ body: desks }));

        const result = await getDesks();

        expect(result).toEqual(desks);
        expect(fetchMock).toHaveBeenCalledWith(`${BASE_URL}/api/desks`, {
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer abc123' }
        });
    });

    it('returns an empty array when the server responds with an error status', async () => {
        fetchMock.mockResolvedValue(mockResponse({ ok: false, status: 500 }));

        const result = await getDesks();

        expect(result).toEqual([]);
    });

    it('sends no Authorization header when no token is stored', async () => {
        fetchMock.mockResolvedValue(mockResponse({ body: [] }));

        await getDesks();

        const [, options] = fetchMock.mock.calls[0];
        expect(options.headers).not.toHaveProperty('Authorization');
    });
});

describe('approveUser', () => {
    it('sends the approval data as a PATCH and returns the approved user', async () => {
        const approval = { role: 'default', deskId: 'desk-7' };
        const approvedUser = { id: 'u1', approval: 'approved' };
        fetchMock.mockResolvedValue(mockResponse({ body: approvedUser }));

        const result = await approveUser('u1', approval);

        expect(result).toEqual(approvedUser);
        const [url, options] = fetchMock.mock.calls[0];
        expect(url).toBe(`${BASE_URL}/users/u1/approve`);
        expect(options.method).toBe('PATCH');
        expect(JSON.parse(options.body)).toEqual(approval);
    });

    it('returns null and logs the server message when approval is rejected', async () => {
        fetchMock.mockResolvedValue(
            mockResponse({ ok: false, status: 400, body: { message: 'Desk already assigned' } })
        );

        const result = await approveUser('u1', { role: 'default', deskId: 'desk-7' });

        expect(result).toBeNull();
        const loggedError = console.error.mock.calls[0][1];
        expect(loggedError.message).toBe('Desk already assigned');
    });

    it('reads the capitalised "Message" field from a .NET-style error body', async () => {
        fetchMock.mockResolvedValue(
            mockResponse({ ok: false, status: 400, body: { Message: 'User not found' } })
        );

        await approveUser('missing', { role: 'cleaner', departmentIds: [1] });

        const loggedError = console.error.mock.calls[0][1];
        expect(loggedError.message).toBe('User not found');
    });
});

describe('updateDeskMinorMajor', () => {
    it('sends major and minor to the desk endpoint and returns the updated desk', async () => {
        const updatedDesk = { id: 'desk-1', minor: 2, departmentId: 'dep-1' };
        fetchMock.mockResolvedValue(mockResponse({ body: updatedDesk }));

        const result = await updateDeskMinorMajor('desk-1', { major: 5, minor: 2 });

        expect(result).toEqual(updatedDesk);
        const [url, options] = fetchMock.mock.calls[0];
        expect(url).toBe(`${BASE_URL}/api/desks/desk-1/minor-major`);
        expect(options.method).toBe('PATCH');
        expect(JSON.parse(options.body)).toEqual({ major: 5, minor: 2 });
    });

    it('returns null when the network request fails', async () => {
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

        const result = await updateDeskMinorMajor('desk-1', { major: 5, minor: 2 });

        expect(result).toBeNull();
    });

    it('keeps an explicit null minor in the body so the desk is removed from its cluster', async () => {
        fetchMock.mockResolvedValue(mockResponse({ body: { id: 'desk-1', minor: null } }));

        await updateDeskMinorMajor('desk-1', { minor: null });

        const [, options] = fetchMock.mock.calls[0];
        expect(options.body).toBe('{"minor":null}');
    });
});

describe('assignDesk', () => {
    it('posts the user id to the desk assignment endpoint and returns the result', async () => {
        const assignment = { deskId: 'desk-3', userId: 'u9' };
        fetchMock.mockResolvedValue(mockResponse({ body: assignment }));

        const result = await assignDesk('desk-3', 'u9');

        expect(result).toEqual(assignment);
        const [url, options] = fetchMock.mock.calls[0];
        expect(url).toBe(`${BASE_URL}/api/desks/desk-3/assignment`);
        expect(options.method).toBe('POST');
        expect(JSON.parse(options.body)).toEqual({ userId: 'u9' });
    });

    it('returns null when the desk is already taken', async () => {
        fetchMock.mockResolvedValue(mockResponse({ ok: false, status: 409 }));

        const result = await assignDesk('desk-3', 'u9');

        expect(result).toBeNull();
    });

    it('still sends a falsy numeric user id of 0', async () => {
        fetchMock.mockResolvedValue(mockResponse({ body: {} }));

        await assignDesk('desk-3', 0);

        const [, options] = fetchMock.mock.calls[0];
        expect(JSON.parse(options.body)).toEqual({ userId: 0 });
    });
});

describe('createDepartment', () => {
    it('sends major as a number with default working hours and returns the new department', async () => {
        const created = { id: 'dep-1', major: 12 };
        fetchMock.mockResolvedValue(mockResponse({ body: created }));

        const result = await createDepartment('12');

        expect(result).toEqual({ ok: true, data: created });
        const [, options] = fetchMock.mock.calls[0];
        expect(JSON.parse(options.body)).toEqual({
            major: 12,
            startTime: '08:00:00',
            endTime: '17:00:00'
        });
    });

    it('returns the server message when the department cannot be created', async () => {
        fetchMock.mockResolvedValue(
            mockResponse({ ok: false, status: 409, body: { message: 'Major already exists' } })
        );

        const result = await createDepartment(12);

        expect(result).toEqual({ ok: false, message: 'Major already exists' });
    });

    it('falls back to a default message when the error response has no JSON body', async () => {
        fetchMock.mockResolvedValue(mockResponse({ ok: false, status: 500, invalidJson: true }));

        const result = await createDepartment(12);

        expect(result).toEqual({ ok: false, message: 'Failed to create department' });
    });
});

describe('syncDesks', () => {
    it('returns how many desks were created by the sync', async () => {
        fetchMock.mockResolvedValue(mockResponse({ body: { createdCount: 4 } }));

        const result = await syncDesks();

        expect(result).toEqual({ ok: true, createdCount: 4 });
    });

    it('returns a network error message when the backend is unreachable', async () => {
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

        const result = await syncDesks();

        expect(result).toEqual({ ok: false, message: 'Network error syncing desks' });
    });

    it('reports 0 created desks when a successful response has an empty body', async () => {
        fetchMock.mockResolvedValue(mockResponse({ status: 204, invalidJson: true }));

        const result = await syncDesks();

        expect(result).toEqual({ ok: true, createdCount: 0 });
    });
});
