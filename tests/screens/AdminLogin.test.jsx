import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AdminLogin from '../../src/screens/AdminLogin';
import { AuthContext } from '../../src/services/AuthContext';
import { BASE_URL } from '../../src/services/api';

let fetchMock;
let loginMock;
let container;

function renderLogin() {
    ({ container } = render(
        <AuthContext.Provider value={{ token: null, login: loginMock, logout: vi.fn() }}>
            <MemoryRouter initialEntries={['/login']}>
                <Routes>
                    <Route path="/login" element={<AdminLogin />} />
                    <Route path="/" element={<div>Dashboard home</div>} />
                </Routes>
            </MemoryRouter>
        </AuthContext.Provider>
    ));
}

function submitCredentials(email, password) {
    fireEvent.change(container.querySelector('input[type="email"]'), { target: { value: email } });
    fireEvent.change(container.querySelector('input[type="password"]'), { target: { value: password } });
    fireEvent.click(screen.getByRole('button', { name: 'Log In' }));
}

beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    loginMock = vi.fn();
});

describe('AdminLogin handleLogin', () => {
    it('logs in with the returned token and navigates to the dashboard on valid credentials', async () => {
        fetchMock.mockResolvedValue({ ok: true, json: async () => ({ token: 'jwt-token' }) });
        renderLogin();

        submitCredentials('admin@smartrise.com', 'secret');

        expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
        expect(loginMock).toHaveBeenCalledWith('jwt-token');
        const [url, options] = fetchMock.mock.calls[0];
        expect(url).toBe(`${BASE_URL}/api/login`);
        expect(JSON.parse(options.body)).toEqual({ UserMail: 'admin@smartrise.com', Password: 'secret' });
    });

    it('shows an error and does not log in when the credentials are rejected', async () => {
        fetchMock.mockResolvedValue({ ok: false, status: 401, json: async () => ({}) });
        renderLogin();

        submitCredentials('admin@smartrise.com', 'wrong');

        expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
        expect(loginMock).not.toHaveBeenCalled();
    });

    it('clears the previous error message when a retry succeeds', async () => {
        fetchMock
            .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({}) })
            .mockResolvedValueOnce({ ok: true, json: async () => ({ token: 'jwt-token' }) });
        renderLogin();
        submitCredentials('admin@smartrise.com', 'wrong');
        await screen.findByText('Invalid email or password');

        submitCredentials('admin@smartrise.com', 'secret');

        await screen.findByText('Dashboard home');
        expect(screen.queryByText('Invalid email or password')).not.toBeInTheDocument();
    });
});
