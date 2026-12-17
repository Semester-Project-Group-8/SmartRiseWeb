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

beforeEach(() => {
    console.error = vi.fn();
});

describe('getDesks', () => {
    it('returns the list of desks', async () => {
        const desks = [{ id: 'desk-1' }, { id: 'desk-2' }];
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => desks });

        const result = await getDesks();

        expect(result).toEqual(desks);
    });

    it('returns an empty list when the server fails', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

        const result = await getDesks();

        expect(result).toEqual([]);
    });

    it('sends the token when the user is logged in', async () => {
        localStorage.setItem('token', 'abc123');
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });

        await getDesks();

        expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/api/desks`, {
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer abc123' }
        });
    });

    it('does not send a token when the user is not logged in', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });

        await getDesks();

        expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/api/desks`, {
            headers: { 'Content-Type': 'application/json' }
        });
    });
});

describe('approveUser', () => {
    it('returns the approved user', async () => {
        const user = { id: 'u1', approval: 'approved' };
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => user });

        const result = await approveUser('u1', { role: 'default', deskId: 'desk-7' });

        expect(result).toEqual(user);
        expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/users/u1/approve`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: 'default', deskId: 'desk-7' })
        });
    });

    it('returns null and logs the error when the server rejects it', async () => {
        const error = { message: 'Desk already assigned' };
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, json: async () => error });

        const result = await approveUser('u1', { role: 'default', deskId: 'desk-7' });

        expect(result).toBeNull();
        expect(console.error).toHaveBeenCalledWith('Error approving user:', new Error('Desk already assigned'));
    });

    it('can also read the error when "Message" has a capital M', async () => {
        const error = { Message: 'User not found' };
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, json: async () => error });

        await approveUser('u1', { role: 'cleaner', departmentIds: [1] });

        expect(console.error).toHaveBeenCalledWith('Error approving user:', new Error('User not found'));
    });
});

describe('updateDeskMinorMajor', () => {
    it('returns the updated desk', async () => {
        const desk = { id: 'desk-1', minor: 2 };
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => desk });

        const result = await updateDeskMinorMajor('desk-1', { major: 5, minor: 2 });

        expect(result).toEqual(desk);
        expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/api/desks/desk-1/minor-major`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ major: 5, minor: 2 })
        });
    });

    it('returns null when there is no connection', async () => {
        globalThis.fetch = vi.fn().mockRejectedValue(new Error('Failed to fetch'));

        const result = await updateDeskMinorMajor('desk-1', { major: 5, minor: 2 });

        expect(result).toBeNull();
    });

    it('can send null as minor', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });

        await updateDeskMinorMajor('desk-1', { minor: null });

        expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/api/desks/desk-1/minor-major`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: '{"minor":null}'
        });
    });
});

describe('assignDesk', () => {
    it('returns the assignment', async () => {
        const assignment = { deskId: 'desk-3', userId: 'u9' };
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => assignment });

        const result = await assignDesk('desk-3', 'u9');

        expect(result).toEqual(assignment);
        expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/api/desks/desk-3/assignment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: 'u9' })
        });
    });

    it('returns null when the desk is already taken', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

        const result = await assignDesk('desk-3', 'u9');

        expect(result).toBeNull();
    });

    it('works when the user id is 0', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });

        await assignDesk('desk-3', 0);

        expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/api/desks/desk-3/assignment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: 0 })
        });
    });
});

describe('createDepartment', () => {
    it('creates a department with default working hours', async () => {
        const department = { id: 'dep-1', major: 12 };
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => department });

        const result = await createDepartment('12');

        expect(result).toEqual({ ok: true, data: department });
        expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/departments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ major: 12, startTime: '08:00:00', endTime: '17:00:00' })
        });
    });

    it('returns the error message from the server', async () => {
        const error = { message: 'Major already exists' };
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, json: async () => error });

        const result = await createDepartment(12);

        expect(result).toEqual({ ok: false, message: 'Major already exists' });
    });

    it('returns a default error message when the server sends no message', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: false,
            json: async () => { throw new Error('No JSON'); }
        });

        const result = await createDepartment(12);

        expect(result).toEqual({ ok: false, message: 'Failed to create department' });
    });
});

describe('syncDesks', () => {
    it('returns how many desks were created', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ createdCount: 4 }) });

        const result = await syncDesks();

        expect(result).toEqual({ ok: true, createdCount: 4 });
    });

    it('returns an error message when there is no connection', async () => {
        globalThis.fetch = vi.fn().mockRejectedValue(new Error('Failed to fetch'));

        const result = await syncDesks();

        expect(result).toEqual({ ok: false, message: 'Network error syncing desks' });
    });

    it('returns 0 when the server sends an empty response', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => { throw new Error('No JSON'); }
        });

        const result = await syncDesks();

        expect(result).toEqual({ ok: true, createdCount: 0 });
    });
});
