import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import AdminLogin from '../../src/screens/AdminLogin';
import { AuthContext } from '../../src/services/AuthContext';
import { BASE_URL } from '../../src/services/api';

let login;

beforeEach(() => {
    login = vi.fn();
    window.history.pushState({}, '', '/login');

    render(
        <AuthContext.Provider value={{ login }}>
            <BrowserRouter>
                <AdminLogin />
            </BrowserRouter>
        </AuthContext.Provider>
    );
});

function fillInAndSubmit(email, password) {
    fireEvent.change(document.querySelector('input[type="email"]'), { target: { value: email } });
    fireEvent.change(document.querySelector('input[type="password"]'), { target: { value: password } });
    fireEvent.click(screen.getByText('Log In'));
}

describe('AdminLogin', () => {
    it('logs in and goes to the home page when the password is correct', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ token: 'my-token' }) });

        fillInAndSubmit('admin@smartrise.com', 'secret');

        await waitFor(() => expect(login).toHaveBeenCalledWith('my-token'));
        await waitFor(() => expect(window.location.pathname).toBe('/'));
        expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ UserMail: 'admin@smartrise.com', Password: 'secret' })
        });
    });

    it('shows an error when the password is wrong', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

        fillInAndSubmit('admin@smartrise.com', 'wrong');

        expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
        expect(login).not.toHaveBeenCalled();
    });

    it('removes the error when the second try is correct', async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });
        fillInAndSubmit('admin@smartrise.com', 'wrong');
        await screen.findByText('Invalid email or password');

        globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ token: 'my-token' }) });
        fillInAndSubmit('admin@smartrise.com', 'secret');

        await waitFor(() => expect(login).toHaveBeenCalledWith('my-token'));
        expect(screen.queryByText('Invalid email or password')).not.toBeInTheDocument();
    });
});
